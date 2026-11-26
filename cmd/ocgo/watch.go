package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"strings"
	"time"

	"ocgo/internal/adapters/render"
	"ocgo/internal/app"
)

// runWatch is the small console companion: one compact screen that repaints in place, so it
// can sit in a terminal next to the pool.
func runWatch(args []string) error {
	fs := flag.NewFlagSet("watch", flag.ExitOnError)
	env := fs.String("env", defaultEnv(), "env file holding the API keys")
	provider := fs.String("provider", "all", "all | ocgo | minimax")
	interval := fs.Duration("interval", 30*time.Second, "repaint interval")
	once := fs.Bool("once", false, "print a single frame and exit")
	noClear := fs.Bool("no-clear", false, "append frames instead of clearing the screen")
	if err := fs.Parse(args); err != nil {
		return err
	}

	instance := buildApp(*env, nil)
	for {
		if err := frame(instance, *env, *provider, *noClear); err != nil {
			fmt.Fprintf(os.Stderr, "ocgo watch: %v\n", err)
		}
		if *once {
			return nil
		}
		time.Sleep(*interval)
	}
}

func frame(instance *app.App, envPath, provider string, noClear bool) error {
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()

	keys, err := instance.Usage(ctx, provider)
	if err != nil {
		return err
	}

	var out strings.Builder
	if !noClear {
		out.WriteString("\033[2J\033[H") // clear screen, cursor home
	}
	fmt.Fprintf(&out, "ocgo watch · %s · %s · every screen is a fresh read\n\n",
		time.Now().Format("15:04:05"), envPath)

	var text strings.Builder
	render.Usage(&text, keys, time.Now().UTC(), true)
	out.WriteString(text.String())
	out.WriteString("\n  ctrl-c to quit\n")

	fmt.Print(out.String())
	return nil
}
