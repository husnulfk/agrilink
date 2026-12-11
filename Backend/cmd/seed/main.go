package main

import (
	"fmt"
	"os"

	"agrilink/internal/config"
	"agrilink/internal/database"
)

// Runs AutoMigrate and seeds idempotent dummy data for Modul 1 into PostgreSQL.
func main() {
	cfg, err := config.Load()
	if err != nil {
		fmt.Fprintf(os.Stderr, "load config: %v\n", err)
		os.Exit(1)
	}

	db, err := database.NewPostgres(cfg.Database, cfg.App.Env)
	if err != nil {
		fmt.Fprintf(os.Stderr, "connect db: %v\n", err)
		os.Exit(1)
	}
	defer database.Close(db)

	if err := database.Migrate(db); err != nil {
		fmt.Fprintf(os.Stderr, "migrate: %v\n", err)
		os.Exit(1)
	}
	if err := database.Seed(db); err != nil {
		fmt.Fprintf(os.Stderr, "seed: %v\n", err)
		os.Exit(1)
	}
	fmt.Println("Migration and Modul 1 dummy data seed completed.")
}
