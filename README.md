# Sixth Degree

Sixth Degree is a full-stack application for exploring how people are connected through a graph of Wikipedia-based relationships. The backend uses Go to collect data, build a graph, and serve search results through a WebSocket API. The frontend uses React and Vite to provide an interactive experience for searching and visualizing paths.

## What the project does

- Builds a relationship graph from a list of seed names.
- Finds the shortest connection path between two people.
- Streams progress updates to the UI while the search runs.
- Visualizes explored nodes and the final path in the browser.

## Project structure

- cmd/fetcher: collects data and generates graph.json
- cmd/search: starts the Go server and API endpoints
- internal: core graph, fetcher, and handler logic
- models: shared data structures
- frontend: React app for the user interface

## Requirements

- Go 1.24 or newer
- Node.js 18 or newer
- npm

## Getting started

1. Clone the repository.
2. Install frontend dependencies:

```bash
cd frontend
npm install
```

3. Build the frontend assets:

```bash
generate
npm run build
```

4. Generate or refresh the graph data:

```bash
cd ..
go run ./cmd/fetcher
```

This reads the seed names from seed_names.txt and creates or updates graph.json.

5. Start the application server:

```bash
go run ./cmd/search
```

The app will be available at http://localhost:8080.

## Development notes

- The Go server serves the built frontend from the dist folder.
- If you want to work on the frontend separately, you can run:

```bash
cd frontend
npm run dev
```

That starts the Vite development server, but the main application still runs through the Go server for the full experience.

## Common commands

Build the frontend:

```bash
cd frontend
npm run build
```

Run the frontend dev server:

```bash
cd frontend
npm run dev
```

Run the Go backend:

```bash
go run ./cmd/search
```

Refresh the graph data:

```bash
go run ./cmd/fetcher
```

## Notes

- The graph data is stored in graph.json and is required before starting the search server.
- If you change the seed list in seed_names.txt, rerun the fetcher command to rebuild the graph.
