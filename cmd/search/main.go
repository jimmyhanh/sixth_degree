package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/jimmyhanh/sixth_degree/internal/graph"
	"github.com/jimmyhanh/sixth_degree/internal/handlers"
	"github.com/jimmyhanh/sixth_degree/models"
	"github.com/gorilla/websocket"
)

// BFS & Websocket server here
func main() {
	g, err := graph.LoadGraph("graph.json")
	if err != nil {
		log.Fatal(err)
	}

	log.Printf("Loaded graph with %d nodes\n", len(*g))

	// Initialize handlers with the graph
	peopleHandler := handlers.NewPeopleHandler(*g)
	graphHandler := handlers.NewGraphHandler(*g)

	// Build handlers and route table
	mux := http.NewServeMux()
	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		handleWebSocket(w, r, *g)
	})
	mux.HandleFunc("/api/people", peopleHandler.HandleGetPeople)
	mux.HandleFunc("/api/graph", graphHandler.HandleGetGraph)
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.Handle("/", spaHandler{staticPath: "dist", indexPath: "index.html"})

	// Start HTTP server
	log.Println("Server starting on :8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}

// spaHandler serves files from the built frontend and falls back to index.html.
type spaHandler struct {
	staticPath string
	indexPath  string
}

func (h spaHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Accept-CH", "Sec-CH-Prefers-Reduced-Data")
	w.Header().Set("Permissions-Policy", "ch-prefers-reduced-data=(*)")
	w.Header().Set("Critical-CH", "Sec-CH-Prefers-Reduced-Data")
	w.Header().Add("Vary", "Sec-CH-Prefers-Reduced-Data")

	requested := r.URL.Path
	if requested == "/" {
		requested = "/" + h.indexPath
	}
	requested = filepath.Clean(requested)
	fullPath := filepath.Join(h.staticPath, requested)

	if info, err := os.Stat(fullPath); err == nil && !info.IsDir() {
		http.ServeFile(w, r, fullPath)
		return
	}

	http.ServeFile(w, r, filepath.Join(h.staticPath, h.indexPath))
}

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // Allowing all origins for now (change in prod)
	},
}

func handleWebSocket(w http.ResponseWriter, r *http.Request, g models.Graph) {
	// Upgrades the HTTP server connection to the WebSocket protocol.
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}
	defer func() {
		_ = conn.WriteMessage(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, ""))
		conn.Close()
	}()

	// Auto-close the ws connection after 15 seconds for safety.
	closeTimer := time.AfterFunc(15*time.Second, func() {
		_ = conn.WriteControl(websocket.CloseMessage,
			websocket.FormatCloseMessage(websocket.CloseNormalClosure, "timeout"),
			time.Now().Add(1*time.Second))
		conn.Close()
	})
	defer closeTimer.Stop()

	for {
		var request models.WSRequest
		err := conn.ReadJSON(&request)
		if err != nil {
			log.Printf("Error reading message: %v", err)
			break // If client disconnected or sent invalid JSON -> exit for loop
		}

		// Collect per-level nodes and counts; stream one message when a level completes
		levelCounts := make(map[int]int)
		nodeLevel := make(map[string]int)
		currentLevel := 0
		currentBatch := make([]string, 0)
		updateCallBack := func(level int, node string) {
			// If we moved to a new level, flush the previous level's nodes
			if currentLevel != 0 && level != currentLevel && len(currentBatch) > 0 {
				_ = conn.WriteJSON(models.WSResponse{
					Type: "level_explored",
					Data: models.LevelExplored{
						Level: currentLevel,
						Nodes: append([]string(nil), currentBatch...),
					},
				})
				currentBatch = currentBatch[:0]
			}

			currentLevel = level
			currentBatch = append(currentBatch, node)

			// Track counts and the first seen level per node
			levelCounts[level]++
			if _, ok := nodeLevel[node]; !ok {
				nodeLevel[node] = level
			}
		}

		if request.StartNode == "" || request.EndNode == "" {
			_ = conn.WriteJSON(models.WSResponse{
				Type: "error",
				Data: "startNode and endNode must both be provided",
			})
			continue
		}

		path, err := graph.FindShortestPath(g, request.StartNode, request.EndNode, updateCallBack)

		if err != nil {
			response := models.WSResponse{
				Type: "error",
				Data: err.Error(), // Send error as a string
			}
			conn.WriteJSON(response)
		} else {
			// Flush the last level batch if any
			if currentLevel != 0 && len(currentBatch) > 0 {
				_ = conn.WriteJSON(models.WSResponse{
					Type: "level_explored",
					Data: models.LevelExplored{
						Level: currentLevel,
						Nodes: append([]string(nil), currentBatch...),
					},
				})
			}

			// Send one summary per level in the final path
			for i := 0; i < len(path); i++ {
				node := path[i]
				lvl := i + 1
				// This sets BFS true level once value known
				if recorded, ok := nodeLevel[node]; ok {
					lvl = recorded
				}
				count := levelCounts[lvl]
				_ = conn.WriteJSON(models.WSResponse{
					Type: "node_explored",
					Data: models.NodeExplored{
						Level:                lvl,
						Node:                 node,
						NodesExploredAtLevel: count,
					},
				})
			}
			response := models.WSResponse{
				Type: "path_found",
				Data: models.PathFound{
					Path:   path,
					Length: len(path),
				},
			}
			conn.WriteJSON(response)
		}
	}
}
