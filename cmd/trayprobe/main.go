// Command trayprobe is a minimal systray program: it exists only to answer whether a bare
// tray works on this machine, separating environmental failure from ocgo-tray's own code.
package main

import (
	"fmt"
	"os"

	"fyne.io/systray"
)

func main() {
	out, _ := os.Create("trayprobe.log")
	fmt.Fprintln(out, "start")
	out.Close()

	systray.Run(func() {
		f, _ := os.OpenFile("trayprobe.log", os.O_APPEND|os.O_WRONLY, 0644)
		fmt.Fprintln(f, "READY: onReady ran")
		f.Close()
		systray.SetTitle("probe")
		systray.SetTooltip("probe")
		item := systray.AddMenuItem("quit", "quit")
		go func() {
			<-item.ClickedCh
			systray.Quit()
		}()
	}, func() {
		f, _ := os.OpenFile("trayprobe.log", os.O_APPEND|os.O_WRONLY, 0644)
		fmt.Fprintln(f, "exit")
		f.Close()
	})
}
