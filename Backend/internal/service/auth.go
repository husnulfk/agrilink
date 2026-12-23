package service

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"agrilink/internal/model"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var (
	ErrEmailExists        = errors.New("email sudah terdaftar")
	ErrInvalidCredentials = errors.New("email atau password salah")
	ErrInvalidToken       = errors.New("token tidak valid atau sudah kedaluwarsa")
)

const (
	TokenTypeAccess  = "access"
	TokenTypeRefresh = "refresh"
)

// Claims defines the signed JWT payload following least-privilege token claims.
type Claims struct {
	Sub  string `json:"sub"`
	Role string `json:"role"`
	Type string `json:"typ"`
	JTI  string `json:"jti"`
	Iat  int64  `json:"iat"`
	Exp  int64  `json:"exp"`
}

// TokenManager signs and verifies HS256 JWT access and refresh tokens using stdlib crypto.
// shortcut: symmetric HS256 for single-service MVP; upgrade to RS256/JWKS if split into microservices.
type TokenManager struct {
	secret     []byte
	accessTTL  time.Duration
	refreshTTL time.Duration
	now        func() time.Time
}

func NewTokenManager(secret string, accessTTL, refreshTTL time.Duration) *TokenManager {
	return &TokenManager{
		secret:     []byte(secret),
		accessTTL:  accessTTL,
		refreshTTL: refreshTTL,
		now:        time.Now,
	}
}

type TokenPair struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	TokenType    string `json:"token_type"`
	ExpiresIn    int64  `json:"expires_in"`
}

func (tm *TokenManager) IssuePair(userID, role string) (TokenPair, error) {
	access, err := tm.sign(userID, role, TokenTypeAccess, tm.accessTTL)
	if err != nil {
		return TokenPair{}, err
	}
	refresh, err := tm.sign(userID, role, TokenTypeRefresh, tm.refreshTTL)
	if err != nil {
		return TokenPair{}, err
	}
	return TokenPair{
		AccessToken:  access,
		RefreshToken: refresh,
		TokenType:    "Bearer",
		ExpiresIn:    int64(tm.accessTTL.Seconds()),
	}, nil
}

func (tm *TokenManager) sign(userID, role, tokenType string, ttl time.Duration) (string, error) {
	now := tm.now().UTC()
	headerJSON, _ := json.Marshal(struct {
		Alg string `json:"alg"`
		Typ string `json:"typ"`
	}{Alg: "HS256", Typ: "JWT"})

	claimsJSON, err := json.Marshal(Claims{
		Sub:  userID,
		Role: role,
		Type: tokenType,
		JTI:  uuid.NewString(),
		Iat:  now.Unix(),
		Exp:  now.Add(ttl).Unix(),
	})
	if err != nil {
		return "", err
	}

	enc := base64.RawURLEncoding
	unsigned := enc.EncodeToString(headerJSON) + "." + enc.EncodeToString(claimsJSON)
	mac := hmac.New(sha256.New, tm.secret)
	mac.Write([]byte(unsigned))
	sig := enc.EncodeToString(mac.Sum(nil))
	return unsigned + "." + sig, nil
}

// Verify validates signature (constant-time), algorithm, token type, and expiration.
func (tm *TokenManager) Verify(tokenStr, expectedType string) (*Claims, error) {
	parts := strings.Split(tokenStr, ".")
	if len(parts) != 3 {
		return nil, ErrInvalidToken
	}

	enc := base64.RawURLEncoding
	headerBytes, err := enc.DecodeString(parts[0])
	if err != nil {
		return nil, ErrInvalidToken
	}
	var header struct {
		Alg string `json:"alg"`
		Typ string `json:"typ"`
	}
	if err := json.Unmarshal(headerBytes, &header); err != nil || header.Alg != "HS256" {
		return nil, ErrInvalidToken
	}

	gotSig, err := enc.DecodeString(parts[2])
	if err != nil {
		return nil, ErrInvalidToken
	}
	mac := hmac.New(sha256.New, tm.secret)
	mac.Write([]byte(parts[0] + "." + parts[1]))
	if !hmac.Equal(gotSig, mac.Sum(nil)) {
		return nil, ErrInvalidToken
	}

	claimsBytes, err := enc.DecodeString(parts[1])
	if err != nil {
		return nil, ErrInvalidToken
	}
	var claims Claims
	if err := json.Unmarshal(claimsBytes, &claims); err != nil {
		return nil, ErrInvalidToken
	}
	if claims.Sub == "" || claims.Type != expectedType || tm.now().UTC().Unix() >= claims.Exp {
		return nil, ErrInvalidToken
	}
	return &claims, nil
}

// AuthService handles user registration, credential verification, and token refresh.
type AuthService struct {
	db       *gorm.DB
	tokens   *TokenManager
	activity *ActivityService
}

func NewAuthService(db *gorm.DB, tokens *TokenManager) *AuthService {
	return &AuthService{db: db, tokens: tokens, activity: NewActivityService(db)}
}

type SignUpInput struct {
	Name     string
	Email    string
	Phone    string
	Password string
	Role     string // FARMER | BUYER
	District string
	Regency  string
	Lat      float64
	Lng      float64
}

type AuthResult struct {
	User   *model.User `json:"user"`
	Tokens TokenPair   `json:"tokens"`
}

func (s *AuthService) SignUp(ctx context.Context, in SignUpInput) (*AuthResult, error) {
	email := strings.ToLower(strings.TrimSpace(in.Email))
	role := strings.ToUpper(strings.TrimSpace(in.Role))
	if role != model.RoleFarmer && role != model.RoleBuyer {
		return nil, ErrInvalidInput
	}
	if len(in.Password) < 8 || email == "" || strings.TrimSpace(in.Name) == "" {
		return nil, ErrInvalidInput
	}

	var existing int64
	if err := s.db.WithContext(ctx).Model(&model.User{}).Where("email = ?", email).Count(&existing).Error; err != nil {
		return nil, err
	}
	if existing > 0 {
		return nil, ErrEmailExists
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), 12)
	if err != nil {
		return nil, err
	}

	prefix := "frm_"
	if role == model.RoleBuyer {
		prefix = "byr_"
	}

	user := &model.User{
		ID:           prefix + shortID(),
		Name:         strings.TrimSpace(in.Name),
		Email:        email,
		Phone:        strings.TrimSpace(in.Phone),
		PasswordHash: string(hash),
		Role:         role,
		District:     strings.TrimSpace(in.District),
		Regency:      strings.TrimSpace(in.Regency),
		Lat:          in.Lat,
		Lng:          in.Lng,
	}
	if err := s.db.WithContext(ctx).Create(user).Error; err != nil {
		return nil, err
	}

	pair, err := s.tokens.IssuePair(user.ID, user.Role)
	if err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    user.ID,
		ActorRole:  user.Role,
		Action:     model.AuditActionSignUp,
		EntityType: model.EntityUser,
		EntityID:   user.ID,
		Metadata: map[string]any{
			"email": user.Email,
			"role":  user.Role,
		},
	})
	return &AuthResult{User: user, Tokens: pair}, nil
}

func (s *AuthService) SignIn(ctx context.Context, email, password string) (*AuthResult, error) {
	normEmail := strings.ToLower(strings.TrimSpace(email))
	var user model.User
	err := s.db.WithContext(ctx).Where("email = ?", normEmail).First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrInvalidCredentials
	}
	if err != nil {
		return nil, err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return nil, ErrInvalidCredentials
	}

	pair, err := s.tokens.IssuePair(user.ID, user.Role)
	if err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    user.ID,
		ActorRole:  user.Role,
		Action:     model.AuditActionSignIn,
		EntityType: model.EntityUser,
		EntityID:   user.ID,
		Metadata:   map[string]any{"role": user.Role},
	})
	return &AuthResult{User: &user, Tokens: pair}, nil
}

func (s *AuthService) Refresh(ctx context.Context, refreshToken string) (*AuthResult, error) {
	claims, err := s.tokens.Verify(refreshToken, TokenTypeRefresh)
	if err != nil {
		return nil, ErrInvalidToken
	}

	var user model.User
	if err := s.db.WithContext(ctx).First(&user, "id = ?", claims.Sub).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrInvalidToken
		}
		return nil, err
	}

	pair, err := s.tokens.IssuePair(user.ID, user.Role)
	if err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    user.ID,
		ActorRole:  user.Role,
		Action:     model.AuditActionRefresh,
		EntityType: model.EntityUser,
		EntityID:   user.ID,
	})
	return &AuthResult{User: &user, Tokens: pair}, nil
}

func (s *AuthService) GetUserByID(ctx context.Context, userID string) (*model.User, error) {
	var user model.User
	if err := s.db.WithContext(ctx).First(&user, "id = ?", userID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &user, nil
}

type UpdateProfileInput struct {
	Name                  *string
	Phone                 *string
	District              *string
	Regency               *string
	Lat                   *float64
	Lng                   *float64
	PreferredDeliverySlot  *string
	DefaultDeliveryAddress *string
	DefaultDeliveryNote    *string
	BankAccount            *string
	Bio                    *string
	ResponseTime          *string
	HarvestWindow         *string
	Facility              *string
	AvatarURL             *string
}

func (s *AuthService) UpdateProfile(ctx context.Context, userID string, in UpdateProfileInput) (*model.User, error) {
	var user model.User
	if err := s.db.WithContext(ctx).First(&user, "id = ?", userID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if in.Name != nil {
		name := strings.TrimSpace(*in.Name)
		if len(name) < 2 {
			return nil, ErrInvalidInput
		}
		user.Name = name
	}
	if in.Phone != nil {
		user.Phone = strings.TrimSpace(*in.Phone)
	}
	if in.District != nil {
		user.District = strings.TrimSpace(*in.District)
	}
	if in.Regency != nil {
		user.Regency = strings.TrimSpace(*in.Regency)
	}
	if in.Lat != nil {
		user.Lat = *in.Lat
	}
	if in.Lng != nil {
		user.Lng = *in.Lng
	}
	if in.PreferredDeliverySlot != nil {
		user.PreferredDeliverySlot = strings.TrimSpace(*in.PreferredDeliverySlot)
	}
	if in.DefaultDeliveryAddress != nil {
		user.DefaultDeliveryAddress = strings.TrimSpace(*in.DefaultDeliveryAddress)
	}
	if in.DefaultDeliveryNote != nil {
		user.DefaultDeliveryNote = strings.TrimSpace(*in.DefaultDeliveryNote)
	}
	if in.BankAccount != nil {
		user.BankAccount = strings.TrimSpace(*in.BankAccount)
	}
	if in.Bio != nil {
		user.Bio = strings.TrimSpace(*in.Bio)
	}
	if in.ResponseTime != nil {
		user.ResponseTime = strings.TrimSpace(*in.ResponseTime)
	}
	if in.HarvestWindow != nil {
		user.HarvestWindow = strings.TrimSpace(*in.HarvestWindow)
	}
	if in.Facility != nil {
		user.Facility = strings.TrimSpace(*in.Facility)
	}
	if in.AvatarURL != nil {
		user.AvatarURL = strings.TrimSpace(*in.AvatarURL)
	}

	if err := s.db.WithContext(ctx).Save(&user).Error; err != nil {
		return nil, err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    user.ID,
		ActorRole:  user.Role,
		Action:     model.AuditActionProfileUpdated,
		EntityType: model.EntityUser,
		EntityID:   user.ID,
	})
	return &user, nil
}

// RequestPasswordReset logs a password reset request when a matching email exists.
// Always returns nil for syntactically valid emails to avoid account enumeration.
func (s *AuthService) RequestPasswordReset(ctx context.Context, email string) error {
	normEmail := strings.ToLower(strings.TrimSpace(email))
	if normEmail == "" || !strings.Contains(normEmail, "@") {
		return ErrInvalidInput
	}
	if s.db == nil {
		return nil
	}
	var user model.User
	err := s.db.WithContext(ctx).Select("id, role").Where("email = ?", normEmail).First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	s.activity.recordAuditBestEffort(ctx, AuditInput{
		ActorID:    user.ID,
		ActorRole:  user.Role,
		Action:     model.AuditActionPasswordResetReq,
		EntityType: model.EntityUser,
		EntityID:   user.ID,
		Metadata:   map[string]any{"email": normEmail},
	})
	return nil
}
