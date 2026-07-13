package graph

import (
	"encoding/json"
	"log"
	"os"

	"github.com/jimmyhanh/sixth_degree/models"
)

// Load graph.json into memory
func LoadGraph(filename string) (*models.Graph, error) {
	file, err := os.Open(filename)
	if err != nil {
		// Stops program because if no graph then no BFS and no app
		log.Fatal("Failed to open file to load graph. ", err)
	}
	defer file.Close()

	// Decode into a generic map first to tolerate nulls and non-uniform values,
	// then convert into the expected models.Graph (map[string][]string).
	var raw map[string]interface{}
	if err := json.NewDecoder(file).Decode(&raw); err != nil {
		log.Fatal("Failed to decode graph file into graph type, (breaks BFS). ", err)
	}

	graph := make(models.Graph)
	for k, v := range raw {
		if v == nil {
			graph[k] = []string{}
			continue
		}
		// Expecting an array of strings
		arr, ok := v.([]interface{})
		if !ok {
			// If it's a single string, coerce to slice; otherwise error
			if s, ok2 := v.(string); ok2 {
				graph[k] = []string{s}
				continue
			}
			log.Fatalf("unexpected type for graph node %q: %T", k, v)
		}
		neighbors := make([]string, 0, len(arr))
		for _, item := range arr {
			if item == nil {
				continue
			}
			if s, ok := item.(string); ok {
				neighbors = append(neighbors, s)
			} else {
				log.Fatalf("unexpected neighbor type for node %q: %T", k, item)
			}
		}
		graph[k] = neighbors
	}

	return &graph, nil

}
