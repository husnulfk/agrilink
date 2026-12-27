package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

// Config holds all runtime configuration for the AgriLink API server.
type Config struct {
	App      AppConfig
	Server   ServerConfig
	Database DatabaseConfig
	CORS     CORSConfig
	Auth     AuthConfig
	AI         AIConfig
	Gemini     GeminiConfig
	Cloudflare CloudflareConfig
	Nvidia     NvidiaConfig
	Media      MediaConfig
}

type GeminiConfig struct {
	APIKeys  []string
	Model    string
	BaseURL  string
	Timeout  time.Duration
	CacheTTL time.Duration
}

type CloudflareConfig struct {
	AccountID string
	APITokens []string
	Model     string
	BaseURL   string
	Timeout   time.Duration
}

type NvidiaConfig struct {
	APIKeys        []string
	Model          string
	BaseURL        string
	Timeout        time.Duration
	EnableThinking bool
}

type MediaConfig struct {
	UploadDir             string
	PublicBaseURL         string
	MaxAvatarBytes        int64
	MaxEvidenceBytes      int64
	EvidenceRetentionDays int
}

type AIConfig struct {
	BaseURL string
	APIKey  string
	Timeout time.Duration
}

type AuthConfig struct {
	JWTSecret       string
	AccessTokenTTL  time.Duration
	RefreshTokenTTL time.Duration
}

type AppConfig struct {
	Name string
	Env  string // development, staging, production
}

type ServerConfig struct {
	Host            string
	Port            string
	ReadTimeout     time.Duration
	WriteTimeout    time.Duration
	IdleTimeout     time.Duration
	ShutdownTimeout time.Duration
}

type DatabaseConfig struct {
	Host            string
	Port            string
	User            string
	Password        string
	Name            string
	SSLMode         string
	TimeZone        string
	MaxOpenConns    int
	MaxIdleConns    int
	ConnMaxLifetime time.Duration
	ConnMaxIdleTime time.Duration
}

type CORSConfig struct {
	AllowedOrigins []string
}

// DSN builds the PostgreSQL connection string for GORM.
func (d DatabaseConfig) DSN() string {
	return fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=%s",
		d.Host, d.User, d.Password, d.Name, d.Port, d.SSLMode, d.TimeZone,
	)
}

// Load reads environment variables (loading .env if present) into Config.
func Load() (*Config, error) {
	// Ignore error if .env does not exist (e.g., in containers/CI).
	_ = godotenv.Load()

	cfg := &Config{
		App: AppConfig{
			Name: getEnv("APP_NAME", "AgriLink"),
			Env:  getEnv("APP_ENV", "development"),
		},
		Server: ServerConfig{
			Host:            getEnv("SERVER_HOST", "0.0.0.0"),
			Port:            getEnv("SERVER_PORT", "8080"),
			ReadTimeout:     getEnvDuration("SERVER_READ_TIMEOUT", 10*time.Second),
			WriteTimeout:    getEnvDuration("SERVER_WRITE_TIMEOUT", 90*time.Second),
			IdleTimeout:     getEnvDuration("SERVER_IDLE_TIMEOUT", 60*time.Second),
			ShutdownTimeout: getEnvDuration("SERVER_SHUTDOWN_TIMEOUT", 10*time.Second),
		},
		Database: DatabaseConfig{
			Host:            getEnv("DB_HOST", "localhost"),
			Port:            getEnv("DB_PORT", "5432"),
			User:            getEnv("DB_USER", "agrilink"),
			Password:        getEnv("DB_PASSWORD", "agrilink_secret"),
			Name:            getEnv("DB_NAME", "agrilink"),
			SSLMode:         getEnv("DB_SSLMODE", "disable"),
			TimeZone:        getEnv("DB_TIMEZONE", "Asia/Jakarta"),
			MaxOpenConns:    getEnvInt("DB_MAX_OPEN_CONNS", 25),
			MaxIdleConns:    getEnvInt("DB_MAX_IDLE_CONNS", 10),
			ConnMaxLifetime: getEnvDuration("DB_CONN_MAX_LIFETIME", 30*time.Minute),
			ConnMaxIdleTime: getEnvDuration("DB_CONN_MAX_IDLE_TIME", 5*time.Minute),
		},
		CORS: CORSConfig{
			AllowedOrigins: getEnvSlice("CORS_ALLOWED_ORIGINS", []string{"*"}),
		},
		Auth: AuthConfig{
			JWTSecret:       getEnv("JWT_SECRET", "agrilink-dev-secret-change-in-production"),
			AccessTokenTTL:  getEnvDuration("JWT_ACCESS_TTL", 15*time.Minute),
			RefreshTokenTTL: getEnvDuration("JWT_REFRESH_TTL", 7*24*time.Hour),
		},
		AI: AIConfig{
			BaseURL: strings.TrimRight(getEnv("AI_SERVICE_URL", ""), "/"),
			APIKey:  getEnv("AI_SERVICE_API_KEY", ""),
			Timeout: getEnvDuration("AI_SERVICE_TIMEOUT", 5*time.Second),
		},
		Gemini: GeminiConfig{
			APIKeys:  loadKeyList("GEMINI_API_KEYS", "GEMINI_API_KEY"),
			Model:    getEnv("GEMINI_MODEL", "gemma-4-26b-a4b-it"),
			BaseURL:  strings.TrimRight(getEnv("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta"), "/"),
			Timeout:  getEnvDuration("GEMINI_TIMEOUT", 35*time.Second),
			CacheTTL: getEnvDuration("GEMINI_CACHE_TTL", 5*time.Minute),
		},
		Cloudflare: CloudflareConfig{
			AccountID: strings.TrimSpace(getEnv("CLOUDFLARE_ACCOUNT_ID", "")),
			APITokens: loadKeyList("CLOUDFLARE_API_TOKENS", "CLOUDFLARE_API_TOKEN"),
			Model:     getEnv("CLOUDFLARE_MODEL", "@cf/google/gemma-4-26b-a4b-it"),
			BaseURL:   strings.TrimRight(getEnv("CLOUDFLARE_BASE_URL", ""), "/"),
			Timeout:   getEnvDuration("CLOUDFLARE_TIMEOUT", 50*time.Second),
		},
		Nvidia: NvidiaConfig{
			APIKeys:        loadKeyList("NVIDIA_API_KEYS", "NVIDIA_API_KEY"),
			Model:          getEnv("NVIDIA_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b"),
			BaseURL:        strings.TrimRight(getEnv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1"), "/"),
			Timeout:        getEnvDuration("NVIDIA_TIMEOUT", 65*time.Second),
			EnableThinking: getEnvBool("NVIDIA_ENABLE_THINKING", true),
		},
		Media: MediaConfig{
			UploadDir:             getEnv("MEDIA_UPLOAD_DIR", "./uploads"),
			PublicBaseURL:         strings.TrimRight(getEnv("MEDIA_PUBLIC_BASE_URL", ""), "/"),
			MaxAvatarBytes:        int64(getEnvInt("MEDIA_MAX_AVATAR_BYTES", 350*1024)),
			MaxEvidenceBytes:      int64(getEnvInt("MEDIA_MAX_EVIDENCE_BYTES", 1024*1024)),
			EvidenceRetentionDays: getEnvInt("MEDIA_EVIDENCE_RETENTION_DAYS", 60),
		},
	}

	return cfg, nil
}

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok && val != "" {
		return val
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	val, ok := os.LookupEnv(key)
	if !ok || val == "" {
		return fallback
	}
	n, err := strconv.Atoi(val)
	if err != nil {
		return fallback
	}
	return n
}

func getEnvDuration(key string, fallback time.Duration) time.Duration {
	val, ok := os.LookupEnv(key)
	if !ok || val == "" {
		return fallback
	}
	d, err := time.ParseDuration(val)
	if err != nil {
		return fallback
	}
	return d
}

func getEnvSlice(key string, fallback []string) []string {
	val, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(val) == "" {
		return fallback
	}
	parts := strings.Split(val, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	if len(out) == 0 {
		return fallback
	}
	return out
}

func loadKeyList(multiEnv, singleEnv string) []string {
	seen := make(map[string]struct{})
	var out []string
	for _, envName := range []string{multiEnv, singleEnv} {
		for _, k := range getEnvSlice(envName, nil) {
			if _, dup := seen[k]; dup {
				continue
			}
			seen[k] = struct{}{}
			out = append(out, k)
		}
	}
	return out
}

func getEnvBool(key string, fallback bool) bool {
	val, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(val) == "" {
		return fallback
	}
	b, err := strconv.ParseBool(strings.TrimSpace(val))
	if err != nil {
		return fallback
	}
	return b
}
