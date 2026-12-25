package service

import (
	"sort"
	"strings"
	"unicode"
)

type vocabEntry struct {
	freq      int
	isPrimary bool
}

// SearchProducts filters, relevance-ranks, and suggests query corrections/completions
// (e.g. "bera" -> "beras", "brras" -> "beras").
func SearchProducts(cards []ProductCardView, f ProductFilter) ([]ProductCardView, string) {
	qNorm := normalizeSearchText(f.Query)
	qTokens := strings.Fields(qNorm)
	cat := strings.ToUpper(strings.TrimSpace(f.Category))
	grade := strings.ToUpper(strings.TrimSpace(f.Grade))
	harv := strings.ToUpper(strings.TrimSpace(f.Harvest))
	priceRange := strings.ToUpper(strings.TrimSpace(f.PriceRange))
	sortBy := strings.ToUpper(strings.TrimSpace(f.Sort))
	hasCoords := f.Lat != 0 || f.Lng != 0
	maxDist := f.MaxDistKm
	if hasCoords && maxDist <= 0 {
		maxDist = MaxPoolingRadiusKm
	}

	type scoredCard struct {
		card  ProductCardView
		score int
	}

	matches := make([]scoredCard, 0, len(cards))
	for _, p := range cards {
		if cat != "" && cat != "ALL" && p.Category != cat {
			continue
		}
		if grade != "" && grade != "ALL" && p.QualityGrade != grade {
			continue
		}
		if harv != "" && harv != "ALL" && p.HarvestKey != harv {
			continue
		}
		switch priceRange {
		case "UNDER15":
			if p.PricePerKg >= 15000 {
				continue
			}
		case "MID15_25":
			if p.PricePerKg < 15000 || p.PricePerKg > 25000 {
				continue
			}
		case "OVER25":
			if p.PricePerKg <= 25000 {
				continue
			}
		}
		if hasCoords && maxDist > 0 && p.DistKm > maxDist {
			continue
		}
		if qNorm == "" {
			matches = append(matches, scoredCard{card: p, score: 0})
			continue
		}
		if s := ScoreProduct(p, qNorm, qTokens); s > 0 {
			matches = append(matches, scoredCard{card: p, score: s})
		}
	}

	switch sortBy {
	case "CHEAPEST":
		sort.SliceStable(matches, func(i, j int) bool { return matches[i].card.PricePerKg < matches[j].card.PricePerKg })
	case "NEAREST":
		sort.SliceStable(matches, func(i, j int) bool { return matches[i].card.DistKm < matches[j].card.DistKm })
	default:
		if qNorm != "" {
			sort.SliceStable(matches, func(i, j int) bool { return matches[i].score > matches[j].score })
		}
	}

	out := make([]ProductCardView, len(matches))
	for i, m := range matches {
		out[i] = m.card
	}

	var suggestion string
	if len(qTokens) > 0 {
		vocab := buildSearchVocab(cards)
		suggestion = suggestQuery(qNorm, qTokens, vocab)
	}
	return out, suggestion
}

// ScoreProduct returns a relevance score (0 means no match).
func ScoreProduct(p ProductCardView, qNorm string, qTokens []string) int {
	if qNorm == "" || len(qTokens) == 0 {
		return 0
	}

	nameNorm := normalizeSearchText(p.Name)
	cmdNorm := normalizeSearchText(p.Commodity)
	shortNorm := normalizeSearchText(p.ShortName)
	originNorm := normalizeSearchText(p.Origin)
	farmerNorm := normalizeSearchText(p.FarmerName)

	if nameNorm == qNorm || cmdNorm == qNorm || (shortNorm != "" && shortNorm == qNorm) {
		return 100
	}
	if strings.HasPrefix(nameNorm, qNorm) || strings.HasPrefix(cmdNorm, qNorm) || (shortNorm != "" && strings.HasPrefix(shortNorm, qNorm)) {
		return 85
	}

	primaryWords := splitUniqueWords(nameNorm, cmdNorm, shortNorm)
	allWords := splitUniqueWords(nameNorm, cmdNorm, shortNorm, originNorm, farmerNorm)

	if allTokensPrefixMatch(qTokens, primaryWords) {
		return 75
	}
	if allTokensPrefixMatch(qTokens, allWords) {
		return 70
	}
	if strings.Contains(nameNorm, qNorm) || strings.Contains(cmdNorm, qNorm) || (shortNorm != "" && strings.Contains(shortNorm, qNorm)) {
		return 60
	}
	if strings.Contains(originNorm, qNorm) || strings.Contains(farmerNorm, qNorm) {
		return 45
	}
	if allTokensFuzzyMatch(qTokens, allWords) {
		return 30
	}
	return 0
}

func normalizeSearchText(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	lastSpace := true
	for _, r := range strings.ToLower(strings.TrimSpace(s)) {
		if r == '_' || r == '-' || r == '/' || r == ',' || r == '.' || r == '(' || r == ')' || unicode.IsSpace(r) {
			if !lastSpace {
				b.WriteByte(' ')
				lastSpace = true
			}
			continue
		}
		b.WriteRune(r)
		lastSpace = false
	}
	return strings.TrimSpace(b.String())
}

func splitUniqueWords(fields ...string) []string {
	seen := make(map[string]struct{})
	out := make([]string, 0, 12)
	for _, f := range fields {
		for _, w := range strings.Fields(f) {
			if _, ok := seen[w]; !ok {
				seen[w] = struct{}{}
				out = append(out, w)
			}
		}
	}
	return out
}

func allTokensPrefixMatch(tokens, words []string) bool {
	for _, tok := range tokens {
		matched := false
		for _, w := range words {
			if strings.HasPrefix(w, tok) {
				matched = true
				break
			}
		}
		if !matched {
			return false
		}
	}
	return true
}

func allTokensFuzzyMatch(tokens, words []string) bool {
	for _, tok := range tokens {
		tLen := len([]rune(tok))
		matched := false
		for _, w := range words {
			if strings.HasPrefix(w, tok) || strings.Contains(w, tok) {
				matched = true
				break
			}
			if tLen < 3 {
				continue
			}
			maxDist := 1
			if tLen >= 6 {
				maxDist = 2
			}
			if damerauLevenshtein(tok, w) <= maxDist {
				matched = true
				break
			}
		}
		if !matched {
			return false
		}
	}
	return true
}

func buildSearchVocab(cards []ProductCardView) map[string]vocabEntry {
	vocab := make(map[string]vocabEntry, len(cards)*6)
	add := func(raw string, primary bool) {
		for _, w := range strings.Fields(normalizeSearchText(raw)) {
			if len([]rune(w)) < 3 {
				continue
			}
			e := vocab[w]
			e.freq++
			if primary {
				e.isPrimary = true
			}
			vocab[w] = e
		}
	}
	for _, p := range cards {
		add(p.Name, true)
		add(p.Commodity, true)
		add(p.ShortName, true)
		add(p.Origin, false)
		add(p.FarmerName, false)
	}
	return vocab
}

func suggestQuery(qNorm string, qTokens []string, vocab map[string]vocabEntry) string {
	suggested := make([]string, len(qTokens))
	changed := false

	for i, tok := range qTokens {
		tLen := len([]rune(tok))
		if tLen < 3 {
			suggested[i] = tok
			continue
		}
		if _, exact := vocab[tok]; exact {
			suggested[i] = tok
			continue
		}

		// 1. Prefer prefix completion (e.g. "bera" -> "beras", "karaw" -> "karawang").
		best := ""
		var bestEntry vocabEntry
		bestLen := 1 << 30
		for w, e := range vocab {
			if w == tok || !strings.HasPrefix(w, tok) {
				continue
			}
			wLen := len([]rune(w))
			better := best == "" ||
				(e.isPrimary && !bestEntry.isPrimary) ||
				(e.isPrimary == bestEntry.isPrimary && wLen < bestLen) ||
				(e.isPrimary == bestEntry.isPrimary && wLen == bestLen && e.freq > bestEntry.freq)
			if better {
				best, bestEntry, bestLen = w, e, wLen
			}
		}

		// 2. Fallback to Damerau-Levenshtein typo correction (e.g. "brras" -> "beras").
		if best == "" {
			maxDist := 1
			if tLen >= 5 {
				maxDist = 2
			}
			bestDist := maxDist + 1
			tokRunes := []rune(tok)
			for w, e := range vocab {
				d := damerauLevenshtein(tok, w)
				if d <= 0 || d > maxDist {
					continue
				}
				wRunes := []rune(w)
				if tLen <= 4 && d > 1 && tokRunes[0] != wRunes[0] {
					continue
				}
				if tLen == 5 && d == 2 && tokRunes[0] != wRunes[0] {
					continue
				}
				better := best == "" ||
					d < bestDist ||
					(d == bestDist && e.isPrimary && !bestEntry.isPrimary) ||
					(d == bestDist && e.isPrimary == bestEntry.isPrimary && e.freq > bestEntry.freq)
				if better {
					best, bestEntry, bestDist = w, e, d
				}
			}
		}

		if best != "" {
			suggested[i] = best
			changed = true
		} else {
			suggested[i] = tok
		}
	}

	if !changed {
		return ""
	}
	joined := strings.Join(suggested, " ")
	if joined == qNorm {
		return ""
	}
	return joined
}

// damerauLevenshtein computes optimal string alignment distance between two lowercase strings.
func damerauLevenshtein(a, b string) int {
	ra := []rune(a)
	rb := []rune(b)
	la, lb := len(ra), len(rb)
	if la == 0 {
		return lb
	}
	if lb == 0 {
		return la
	}

	dp := make([][]int, la+1)
	for i := range dp {
		dp[i] = make([]int, lb+1)
		dp[i][0] = i
	}
	for j := 0; j <= lb; j++ {
		dp[0][j] = j
	}
	for i := 1; i <= la; i++ {
		for j := 1; j <= lb; j++ {
			cost := 1
			if ra[i-1] == rb[j-1] {
				cost = 0
			}
			m := dp[i-1][j] + 1
			if ins := dp[i][j-1] + 1; ins < m {
				m = ins
			}
			if sub := dp[i-1][j-1] + cost; sub < m {
				m = sub
			}
			if i > 1 && j > 1 && ra[i-1] == rb[j-2] && ra[i-2] == rb[j-1] {
				if tr := dp[i-2][j-2] + 1; tr < m {
					m = tr
				}
			}
			dp[i][j] = m
		}
	}
	return dp[la][lb]
}
