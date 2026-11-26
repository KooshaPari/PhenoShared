//go:build windows

// Command winprobe bisects the Windows tray init sequence one call at a time, so we can see
// exactly which Win32 call fails instead of guessing. Each call clears last-error first.
//
// Kept as a diagnostic: a tray that refuses to appear is otherwise invisible, and the answer
// (which call returns E_FAIL) is not something the systray library reports usefully.
package main

import (
	"fmt"
	"os"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	shell32  = windows.NewLazySystemDLL("shell32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")

	procGetModuleHandle = kernel32.NewProc("GetModuleHandleW")
	procSetLastError    = kernel32.NewProc("SetLastError")
	procLoadIcon        = user32.NewProc("LoadIconW")
	procLoadCursor      = user32.NewProc("LoadCursorW")
	procRegisterClassEx = user32.NewProc("RegisterClassExW")
	procCreateWindowEx  = user32.NewProc("CreateWindowExW")
	procShellNotifyIcon = shell32.NewProc("Shell_NotifyIconW")
)

type wndClassEx struct {
	Size       uint32
	Style      uint32
	WndProc    uintptr
	ClsExtra   int32
	WndExtra   int32
	Instance   windows.Handle
	Icon       windows.Handle
	Cursor     windows.Handle
	Background windows.Handle
	MenuName   *uint16
	ClassName  *uint16
	IconSm     windows.Handle
}

type notifyIconData struct {
	Size            uint32
	Wnd             windows.Handle
	ID              uint32
	Flags           uint32
	CallbackMessage uint32
	Icon            windows.Handle
	State           uint32
	StateMask       uint32
	Tip             [128]uint16
	Timeout         uint32
	Info            [256]uint16
	Version         uint32
	GUIDOrOr        uintptr
	BalloonIcon     windows.Handle
}

func clearErr() { procSetLastError.Call(0) }

func main() {
	out, _ := os.Create("winprobe.log")
	defer out.Close()
	report := func(format string, args ...any) {
		line := fmt.Sprintf(format, args...)
		fmt.Println(line)
		fmt.Fprintln(out, line)
	}

	instance, _, _ := procGetModuleHandle.Call(0)
	report("GetModuleHandle = 0x%x", instance)

	icon, _, _ := procLoadIcon.Call(0, 32512)
	cursor, _, _ := procLoadCursor.Call(0, 32512)
	report("LoadIcon=0x%x LoadCursor=0x%x", icon, cursor)

	// Test A: built-in STATIC class, plain style — isolates "environment" from "our class".
	staticName := windows.StringToUTF16Ptr("STATIC")
	emptyName := windows.StringToUTF16Ptr("")
	clearErr()
	wA, _, _ := procCreateWindowEx.Call(
		0, uintptr(unsafe.Pointer(staticName)), uintptr(unsafe.Pointer(emptyName)),
		0, 0x80000000, 0x80000000, 0, 0, 0, instance, 0)
	report("A CreateWindowEx(STATIC, style=0) handle=0x%x lastErr=%v", wA, windows.GetLastError())

	// Test B: our registered class with systray's exact style (WS_OVERLAPPEDWINDOW).
	className := windows.StringToUTF16Ptr("SystrayClass")
	wc := wndClassEx{
		Size:       uint32(unsafe.Sizeof(wndClassEx{})),
		Style:      0x0002 | 0x0001,
		WndProc:    windows.NewCallback(func(hw, msg, wp, lp uintptr) uintptr { return 0 }),
		Instance:   windows.Handle(instance),
		Icon:       windows.Handle(icon),
		Cursor:     windows.Handle(cursor),
		Background: windows.Handle(6),
		ClassName:  className,
		IconSm:     windows.Handle(icon),
	}
	atom, _, regErr := procRegisterClassEx.Call(uintptr(unsafe.Pointer(&wc)))
	report("RegisterClassEx atom=0x%x err=%v", atom, regErr)

	clearErr()
	wB, _, _ := procCreateWindowEx.Call(
		0, uintptr(unsafe.Pointer(className)), uintptr(unsafe.Pointer(emptyName)),
		0x00CF0000, 0x80000000, 0x80000000, 0x80000000, 0x80000000, 0, 0, instance, 0)
	report("B CreateWindowEx(SystrayClass, WS_OVERLAPPEDWINDOW) handle=0x%x lastErr=%v", wB, windows.GetLastError())

	if wA == 0 && wB == 0 {
		report("VERDICT: no window can be created at all — environment (window station/desktop), not code")
		return
	}
	if wA != 0 && wB == 0 {
		report("VERDICT: environment fine; our registered class/style is the problem")
		return
	}

	nid := notifyIconData{
		Size:            uint32(unsafe.Sizeof(notifyIconData{})),
		Wnd:             windows.Handle(wB),
		ID:              100,
		Flags:           0x00000001,
		CallbackMessage: 0x0401,
	}
	clearErr()
	res, _, _ := procShellNotifyIcon.Call(0, uintptr(unsafe.Pointer(&nid)))
	report("Shell_NotifyIcon NIM_ADD res=%d lastErr=%v (nidSize=%d)", res, windows.GetLastError(), unsafe.Sizeof(nid))
	if res == 0 {
		report("VERDICT: Shell_NotifyIcon is the failing call")
		return
	}
	report("VERDICT: everything succeeds in this probe")
}
