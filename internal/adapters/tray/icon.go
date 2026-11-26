// Package tray draws the status icon and builds the menu for the cross-platform tray app.
//
// The icon is generated with the standard library (no binary assets): a rounded square with
// three usage bars, wrapped in an ICO container for Windows because that is what the shell
// expects there, while macOS and Linux take the PNG directly.
package tray

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/png"
)

const iconSize = 32

// PNG returns a 32x32 RGBA icon: dark rounded square with three bars of rising height.
func PNG() ([]byte, error) {
	img := image.NewRGBA(image.Rect(0, 0, iconSize, iconSize))

	background := color.RGBA{24, 26, 32, 255}
	rounded := func(x, y int) bool {
		// cheap corner rounding: skip pixels beyond a small radius at the corners
		const r = 6
		corners := [][2]int{{r, r}, {iconSize - r - 1, r}, {r, iconSize - r - 1}, {iconSize - r - 1, iconSize - r - 1}}
		for _, corner := range corners {
			dx, dy := x-corner[0], y-corner[1]
			if dx*dx+dy*dy > r*r && ((x < r || x >= iconSize-r) && (y < r || y >= iconSize-r)) {
				return false
			}
		}
		return true
	}
	for y := 0; y < iconSize; y++ {
		for x := 0; x < iconSize; x++ {
			if rounded(x, y) {
				img.Set(x, y, background)
			}
		}
	}

	// three bars: 5h, weekly, monthly — rising height, the same story the CLI tells
	bars := []struct {
		x, height int
		tint      color.RGBA
	}{
		{6, 8, color.RGBA{90, 200, 250, 255}},
		{14, 16, color.RGBA{140, 220, 130, 255}},
		{22, 24, color.RGBA{255, 190, 80, 255}},
	}
	for _, bar := range bars {
		for y := iconSize - 4 - bar.height; y < iconSize-4; y++ {
			for x := bar.x; x < bar.x+4; x++ {
				img.Set(x, y, bar.tint)
			}
		}
	}

	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

// ICO wraps PNG bytes in an ICO container, which Windows shells accept directly.
func ICO() ([]byte, error) {
	pngBytes, err := PNG()
	if err != nil {
		return nil, err
	}
	header := make([]byte, 6+16)
	binary.LittleEndian.PutUint16(header[0:2], 0)    // reserved
	binary.LittleEndian.PutUint16(header[2:4], 1)    // type: icon
	binary.LittleEndian.PutUint16(header[4:6], 1)    // one image
	header[6] = iconSize                             // width
	header[7] = iconSize                             // height
	header[8] = 0                                    // palette colours
	header[9] = 0                                    // reserved
	binary.LittleEndian.PutUint16(header[10:12], 1)  // colour planes
	binary.LittleEndian.PutUint16(header[12:14], 32) // bits per pixel
	binary.LittleEndian.PutUint32(header[14:18], uint32(len(pngBytes)))
	binary.LittleEndian.PutUint32(header[18:22], 22) // offset: header + one entry
	return append(header, pngBytes...), nil
}
