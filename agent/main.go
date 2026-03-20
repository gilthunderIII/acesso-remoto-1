package main

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/url"
	"time"
	"bytes"
	"image/jpeg"

	"github.com/gorilla/websocket"
	"github.com/pion/webrtc/v3"
	"github.com/kbinani/screenshot"
	"github.com/go-vgo/robotgo"
)

// Signal Message structure
type SignalMessage struct {
	Type      string      `json:"type"`
	TargetId  string      `json:"targetId,omitempty"`
	SenderId  string      `json:"senderId,omitempty"`
	Offer     *webrtc.SessionDescription `json:"offer,omitempty"`
	Answer    *webrtc.SessionDescription `json:"answer,omitempty"`
	Candidate *webrtc.ICECandidateInit    `json:"candidate,omitempty"`
	AccessCode string     `json:"accessCode,omitempty"`
	ClientId  string      `json:"clientId,omitempty"`
}

var (
	accessCode string
	conn       *websocket.Conn
	peerConn   *webrtc.PeerConnection
	dataChannel *webrtc.DataChannel
)

func main() {
	rand.Seed(time.Now().UnixNano())
	accessCode = fmt.Sprintf("%09d", rand.Intn(1000000000))
	
	fmt.Println("--- REMOTE ACCESS AGENT ---")
	fmt.Printf("Access Code: %v\n", accessCode)
	fmt.Println("---------------------------")

	connectToSignaling()

	select {}
}

func connectToSignaling() {
	u := url.URL{Scheme: "ws", Host: "localhost:3001", Path: "/agent-ws"}
	c, _, err := websocket.DefaultDialer.Dial(u.String(), nil)
	if err != nil {
		log.Fatal("Dial error:", err)
	}
	conn = c

	// 1. Register
	reg := SignalMessage{Type: "register", AccessCode: accessCode}
	sendJSON(reg)

	// 2. Message Loop
	go func() {
		for {
			_, message, err := conn.ReadMessage()
			if err != nil {
				log.Println("Read error:", err)
				return
			}

			var msg SignalMessage
			json.Unmarshal(message, &msg)

			switch msg.Type {
			case "connection-request":
				setupWebRTC(msg.ClientId)
			case "offer":
				handleOffer(msg)
			case "ice-candidate":
				if peerConn != nil {
					peerConn.AddICECandidate(*msg.Candidate)
				}
			}
		}
	}()
}

func setupWebRTC(clientId string) {
	config := webrtc.Configuration{
		ICEServers: []webrtc.ICEServer{{URLs: []string{"stun:stun.l.google.com:19302"}}},
	}

	pc, err := webrtc.NewPeerConnection(config)
	if err != nil {
		log.Println("PC error:", err)
		return
	}
	peerConn = pc

	// Create Data Channel for Screen & Input
	dc, err := pc.CreateDataChannel("screen", nil)
	if err != nil {
		log.Println("DC error:", err)
		return
	}
	dataChannel = dc

	dc.OnOpen(func() {
		fmt.Println("DataChannel opened! Starting stream...")
		go streamingLoop()
	})

	dc.OnMessage(func(msg webrtc.DataChannelMessage) {
		handleInput(msg.Data)
	})

	pc.OnICECandidate(func(c *webrtc.ICECandidate) {
		if c != nil {
			sendJSON(SignalMessage{
				Type: "ice-candidate",
				TargetId: clientId,
				Candidate: &webrtc.ICECandidateInit{Candidate: c.ToJSON().Candidate},
			})
		}
	})

	// Create Offer
	offer, _ := pc.CreateOffer(nil)
	pc.SetLocalDescription(offer)
	sendJSON(SignalMessage{
		Type: "offer",
		TargetId: clientId,
		Offer: &offer,
		AccessCode: accessCode,
	})
}

func handleOffer(msg SignalMessage) {
	// If the client initiates the offer
	// (similar logic to above but with CreateAnswer)
}

func streamingLoop() {
	for {
		if dataChannel == nil || dataChannel.ReadyState() != webrtc.DataChannelStateOpen {
			return
		}

		// Capture
		img, err := screenshot.CaptureDisplay(0)
		if err == nil {
			// Encode to JPEG
			var buf bytes.Buffer
			jpeg.Encode(&buf, img, &jpeg.Options{Quality: 60})
			
			// Send in chunks if needed, but DataChannel can handle up to ~64KB comfortably.
			// For HD, we might need more.
			dataChannel.Send(buf.Bytes())
		}

		time.Sleep(100 * time.Millisecond) // ~10 FPS
	}
}

func handleInput(data []byte) {
	// Basic input protocol: [type, x, y, char]
	// Example: type 0=move, 1=click, 2=key
	if len(data) < 1 { return }
	
	switch data[0] {
	case 0: // Mouse Move [type, x_high, x_low, y_high, y_low]
		// Simplified for now
	case 1: // Left Click
		robotgo.Click("left")
	}
}

func sendJSON(v interface{}) {
	b, _ := json.Marshal(v)
	conn.WriteMessage(websocket.TextMessage, b)
}
