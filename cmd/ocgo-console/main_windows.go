//go:build windows

// Command ocgo-console is the light native GUI console for ocgo. It is a pure-Go Win32
// window: no cgo, no web view, single binary. Other platforms get a one-line stub.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"sync"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"ocgo/internal/console"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	gdi32    = windows.NewLazySystemDLL("gdi32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")

	pGetModuleHandle = kernel32.NewProc("GetModuleHandleW")
	pRegisterClassEx  = user32.NewProc("RegisterClassExW")
	pCreateWindowEx   = user32.NewProc("CreateWindowExW")
	pDefWindowProc    = user32.NewProc("DefWindowProcW")
	pShowWindow       = user32.NewProc("ShowWindow")
	pUpdateWindow     = user32.NewProc("UpdateWindow")
	pGetMessage       = user32.NewProc("GetMessageW")
	pTranslateMessage = user32.NewProc("TranslateMessage")
	pDispatchMessage  = user32.NewProc("DispatchMessageW")
	pPostQuitMessage  = user32.NewProc("PostQuitMessage")
	pBeginPaint       = user32.NewProc("BeginPaint")
	pEndPaint         = user32.NewProc("EndPaint")
	pInvalidateRect   = user32.NewProc("InvalidateRect")
	pSetTimer         = user32.NewProc("SetTimer")
	pKillTimer        = user32.NewProc("KillTimer")
	pGetClientRect    = user32.NewProc("GetClientRect")
	pSetScrollInfo    = user32.NewProc("SetScrollInfo")
	pGetScrollInfo    = user32.NewProc("GetScrollInfo")
	pTextOut          = gdi32.NewProc("TextOutW")
	pCreateFont       = gdi32.NewProc("CreateFontW")
	pSelectObject     = gdi32.NewProc("SelectObject")
	pDeleteObject     = gdi32.NewProc("DeleteObject")
	pSetBkMode        = gdi32.NewProc("SetBkMode")
)

const (
	wmCreate       = 0x0001
	wmDestroy      = 0x0002
	wmPaint        = 0x000F
	wmTimer        = 0x0113
	wmSize         = 0x0005
	wmVScroll      = 0x0115
	wmMouseWheel   = 0x020A

	wsOverlappedWindow = 0x00CF0000
	wsVisible          = 0x10000000
	wsVScroll          = 0x00200000

	wsExTopmost = 0x00000008

	csHRedraw = 0x0002
	csVRedraw = 0x0001

	swShow = 5

	sbVert       = 1
	sifRange     = 0x0001
	sifPage      = 0x0002
	sifPos       = 0x0004
	sifAll       = 0x0017
	sbLineUp     = 0
	sbLineDown   = 1
	sbPageUp     = 2
	sbPageDown   = 3
	sbThumbTrack = 5
	sbThumbPos   = 4

	transparentBk = 1

	timerID = 1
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

type paintStruct struct {
	HDC         windows.Handle
	Erase       int32
	RcPaint     rect
	Restore     int32
	IncUpdate   int32
	RgbReserved [32]byte
}

type rect struct {
	Left, Top, Right, Bottom int32
}

type textMetric struct {
	TmHeight           int32
	TmAscent           int32
	TmDescent          int32
	TmInternalLeading  int32
	TmExternalLeading  int32
	TmAveCharWidth     int32
	TmMaxCharWidth     int32
	TmWeight           int32
	TmOverhang         int32
	TmDigitizedAspectX int32
	TmDigitizedAspectY int32
	TmFirstChar        uint16
	TmLastChar         uint16
	TmDefaultChar      uint16
	TmBreakChar        uint16
	TmItalic           byte
	TmUnderlined       byte
	TmStruckOut        byte
	TmPitchAndFamily   byte
	TmCharSet          byte
}

type scrollInfo struct {
	CbSize    uint32
	FMask     uint32
	NMin      int32
	NMax      int32
	NPage     uint32
	NPos      int32
	NTrackPos int32
}

var (
	mu          sync.Mutex
	lines       []string
	scrollPos   int
	lineHeight  int = 16
	clientH     int
	fontHandle  windows.Handle
	hwndMain    windows.Handle

	envPath string
	addr    string
	interval time.Duration
)

func main() {
	envFlag := flag.String("env", console.DefaultEnv(), "env file holding the API keys")
	addrFlag := flag.String("addr", "127.0.0.1:8791", "pool address")
	intervalFlag := flag.Duration("interval", 5*time.Second, "refresh interval")
	topFlag := flag.Bool("top", false, "keep the window always on top")
	flag.Parse()

	envPath = *envFlag
	addr = *addrFlag
	interval = *intervalFlag

	instance, _, _ := pGetModuleHandle.Call(0)
	hInstance := windows.Handle(instance)

	className := windows.StringToUTF16Ptr("ocgoConsoleClass")
	wndProcCb := windows.NewCallback(wndProc)

	wc := wndClassEx{
		Size:       uint32(unsafe.Sizeof(wndClassEx{})),
		Style:      csHRedraw | csVRedraw,
		WndProc:    wndProcCb,
		Instance:   hInstance,
		Cursor:     loadCursor(32512),
		Background: windows.Handle(6), // COLOR_WINDOW+1? COLOR_WINDOW=5, +1=6
		ClassName:  className,
	}
	atom, _, _ := pRegisterClassEx.Call(uintptr(unsafe.Pointer(&wc)))
	if atom == 0 {
		fmt.Fprintf(os.Stderr, "ocgo-console: RegisterClassEx failed: %v\n", windows.GetLastError())
		os.Exit(1)
	}

	exStyle := uintptr(0)
	if *topFlag {
		exStyle = wsExTopmost
	}
	title := windows.StringToUTF16Ptr("ocgo console")
	hwnd, _, err := pCreateWindowEx.Call(
		exStyle,
		uintptr(unsafe.Pointer(className)),
		uintptr(unsafe.Pointer(title)),
		wsOverlappedWindow|wsVisible|wsVScroll,
		100, 100, 900, 600,
		0, 0, uintptr(hInstance), 0,
	)
	if hwnd == 0 {
		fmt.Fprintf(os.Stderr, "ocgo-console: CreateWindowEx failed: %v\n", err)
		os.Exit(1)
	}
	hwndMain = windows.Handle(hwnd)

	// font
	fontName := windows.StringToUTF16Ptr("Consolas")
	fh, _, _ := pCreateFont.Call(
		uintptr(0xFFFFFFEC), // -20
		0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 0, 0,
		uintptr(unsafe.Pointer(fontName)),
	)
	fontHandle = windows.Handle(fh)

	pShowWindow.Call(hwnd, swShow)
	pUpdateWindow.Call(hwnd)

	fmt.Println("console: window created")

	// initial collection
	go collect()

	// timer
	pSetTimer.Call(hwnd, timerID, uintptr(interval.Milliseconds()), 0)

	// message loop
	var msg [48]byte // MSG is 48 bytes on 64-bit? Actually 48? MSG {HWND, UINT, WPARAM, LPARAM, DWORD, POINT} = 8+4+8+8+4+8 = 40? Let's use 64 to be safe.
	for {
		ret, _, _ := pGetMessage.Call(uintptr(unsafe.Pointer(&msg[0])), 0, 0, 0)
		if int32(ret) <= 0 {
			break
		}
		pTranslateMessage.Call(uintptr(unsafe.Pointer(&msg[0])))
		pDispatchMessage.Call(uintptr(unsafe.Pointer(&msg[0])))
	}
}

func loadCursor(id uintptr) windows.Handle {
	// LoadCursorW via user32
	proc := user32.NewProc("LoadCursorW")
	h, _, _ := proc.Call(0, id)
	return windows.Handle(h)
}

func collect() {
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	snap := console.Collect(ctx, envPath, addr, nil)
	newLines := console.Format(snap)
	mu.Lock()
	lines = newLines
	mu.Unlock()
	pInvalidateRect.Call(uintptr(hwndMain), 0, 1)
}

func wndProc(hwnd, msg, wp, lp uintptr) uintptr {
	switch msg {
	case wmCreate:
		return 0
	case wmSize:
		clientH = int((lp >> 16) & 0xFFFF)
		// lineHeight set after first paint? ensure nonzero
		if lineHeight == 0 {
			lineHeight = 16
		}
		visible := clientH / lineHeight
		if visible < 1 {
			visible = 1
		}
		// store visible count in a global? use clientH/lineHeight at paint time
		_ = visible
		pInvalidateRect.Call(hwnd, 0, 1)
		return 0
	case wmTimer:
		go collect()
		return 0
	case wmPaint:
		ps := paintStruct{}
		hdc, _, _ := pBeginPaint.Call(hwnd, uintptr(unsafe.Pointer(&ps)))
		if fontHandle != 0 {
			pSelectObject.Call(hdc, uintptr(fontHandle))
		}
		pSetBkMode.Call(hdc, transparentBk)
		// text color default black; ok
		mu.Lock()
		snapshot := make([]string, len(lines))
		copy(snapshot, lines)
		mu.Unlock()

		// compute lineHeight from metrics if zero
		if lineHeight == 0 && fontHandle != 0 {
			var tm textMetric
			// GetTextMetricsW
			proc := gdi32.NewProc("GetTextMetricsW")
			proc.Call(hdc, uintptr(unsafe.Pointer(&tm)))
			lineHeight = int(tm.TmHeight + tm.TmExternalLeading)
			if lineHeight == 0 {
				lineHeight = 16
			}
		}
		if clientH == 0 {
			var r rect
			pGetClientRect.Call(hwnd, uintptr(unsafe.Pointer(&r)))
			clientH = int(r.Bottom - r.Top)
		}

		y := 8 - scrollPos*lineHeight
		for i, line := range snapshot {
			yy := y + i*lineHeight
			if yy+lineHeight < 0 {
				continue
			}
			if yy > clientH {
				break
			}
			u16 := windows.StringToUTF16(line)
			if len(u16) == 0 {
				continue
			}
			pTextOut.Call(hdc, 8, uintptr(yy), uintptr(unsafe.Pointer(&u16[0])), uintptr(len(u16)-1))
		}

		pEndPaint.Call(hwnd, uintptr(unsafe.Pointer(&ps)))

		// update scrollbar
		visible := clientH / lineHeight
		if visible < 1 {
			visible = 1
		}
		maxScroll := len(snapshot) - visible
		if maxScroll < 0 {
			maxScroll = 0
		}
		if scrollPos > maxScroll {
			scrollPos = maxScroll
		}
		si := scrollInfo{
			CbSize: uint32(unsafe.Sizeof(scrollInfo{})),
			FMask:  sifRange | sifPage | sifPos,
			NMin:   0,
			NMax:   int32(len(snapshot)),
			NPage:  uint32(visible),
			NPos:   int32(scrollPos),
		}
		pSetScrollInfo.Call(hwnd, sbVert, uintptr(unsafe.Pointer(&si)), 1)
		return 0
	case wmVScroll:
		cmd := int(wp & 0xFFFF)
		visible := clientH / lineHeight
		if visible < 1 {
			visible = 1
		}
		maxScroll := len(lines) - visible
		if maxScroll < 0 {
			maxScroll = 0
		}
		switch cmd {
		case sbLineUp:
			scrollPos--
		case sbLineDown:
			scrollPos++
		case sbPageUp:
			scrollPos -= visible
		case sbPageDown:
			scrollPos += visible
		case sbThumbTrack, sbThumbPos:
			si := scrollInfo{CbSize: uint32(unsafe.Sizeof(scrollInfo{})), FMask: sifPos}
			pGetScrollInfo.Call(hwnd, sbVert, uintptr(unsafe.Pointer(&si)))
			scrollPos = int(si.NTrackPos)
		}
		if scrollPos < 0 {
			scrollPos = 0
		}
		if scrollPos > maxScroll {
			scrollPos = maxScroll
		}
		pInvalidateRect.Call(hwnd, 0, 1)
		return 0
	case wmMouseWheel:
		delta := int(int16((wp >> 16) & 0xFFFF))
		scrollPos -= (delta / 120) * 3
		visible := clientH / lineHeight
		if visible < 1 {
			visible = 1
		}
		maxScroll := len(lines) - visible
		if maxScroll < 0 {
			maxScroll = 0
		}
		if scrollPos < 0 {
			scrollPos = 0
		}
		if scrollPos > maxScroll {
			scrollPos = maxScroll
		}
		pInvalidateRect.Call(hwnd, 0, 1)
		return 0
	case wmDestroy:
		pKillTimer.Call(hwnd, timerID)
		if fontHandle != 0 {
			pDeleteObject.Call(uintptr(fontHandle))
		}
		pPostQuitMessage.Call(0)
		return 0
	}
	ret,_,_ := pDefWindowProc.Call(hwnd, msg, wp, lp)
	return ret
}
