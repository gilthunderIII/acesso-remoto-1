package main

import (
	"bufio"
	"encoding/json"
	"os"
	"syscall"
)

var (
	user32       = syscall.NewLazyDLL("user32.dll")
	setCursorPos = user32.NewProc("SetCursorPos")
	mouseEvent   = user32.NewProc("mouse_event")
	keybdEvent   = user32.NewProc("keybd_event")
)

const (
	MOUSEEVENTF_MOVE      = 0x0001
	MOUSEEVENTF_LEFTDOWN  = 0x0002
	MOUSEEVENTF_LEFTUP    = 0x0004
	MOUSEEVENTF_RIGHTDOWN = 0x0008
	MOUSEEVENTF_RIGHTUP   = 0x0010
	MOUSEEVENTF_ABSOLUTE  = 0x8000
	KEYEVENTF_KEYUP       = 0x0002
)

func main() {
	scanner := bufio.NewScanner(os.Stdin)
	for scanner.Scan() {
		line := scanner.Bytes()
		var data map[string]interface{}
		if err := json.Unmarshal(line, &data); err != nil {
			continue
		}
		
		inputType, _ := data["type"].(string)
		switch inputType {
		case "move":
			px, okPx := data["px"].(float64)
			py, okPy := data["py"].(float64)
			if okPx && okPy {
				targetX := uint32(px * 65535)
				targetY := uint32(py * 65535)
				mouseEvent.Call(MOUSEEVENTF_ABSOLUTE|MOUSEEVENTF_MOVE, uintptr(targetX), uintptr(targetY), 0, 0)
			}
		case "click":
			px, okPx := data["px"].(float64)
			py, okPy := data["py"].(float64)
			if okPx && okPy {
				targetX := uint32(px * 65535)
				targetY := uint32(py * 65535)
				mouseEvent.Call(MOUSEEVENTF_ABSOLUTE|MOUSEEVENTF_MOVE, uintptr(targetX), uintptr(targetY), 0, 0)
			}
			mouseEvent.Call(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
			mouseEvent.Call(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
		case "rightclick":
			px, okPx := data["px"].(float64)
			py, okPy := data["py"].(float64)
			if okPx && okPy {
				targetX := uint32(px * 65535)
				targetY := uint32(py * 65535)
				mouseEvent.Call(MOUSEEVENTF_ABSOLUTE|MOUSEEVENTF_MOVE, uintptr(targetX), uintptr(targetY), 0, 0)
			}
			mouseEvent.Call(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0)
			mouseEvent.Call(MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0)
		case "keydown":
			keyCode, ok := data["keyCode"].(float64)
			if ok {
				keybdEvent.Call(uintptr(byte(keyCode)), 0, 0, 0)
			}
		case "keyup":
			keyCode, ok := data["keyCode"].(float64)
			if ok {
				keybdEvent.Call(uintptr(byte(keyCode)), 0, KEYEVENTF_KEYUP, 0)
			}
		}
	}
}
