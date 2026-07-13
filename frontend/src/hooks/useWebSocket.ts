import { useState, useRef, useCallback } from 'react';
import { LogMessage, SearchParams, WebSocketMessage, WebSocketRequest, NodeExploredData, PathFoundData, LevelExploredData } from '../types';

export const useWebSocket = () => {
  const [messages, setMessages] = useState<LogMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [exploredNodes, setExploredNodes] = useState<string[]>([]);
  const [activePath, setActivePath] = useState<string[]>([]);
  const exploredNodesSet = useRef<Set<string>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);

  const addLogMessage = useCallback((content: string, type: LogMessage['type'] = 'info') => {
    const newMessage: LogMessage = {
      id: Math.random().toString(36).substring(2) + Date.now().toString(36),
      timestamp: new Date(),
      content,
      type,
    };
    setMessages(prev => [...prev, newMessage]);
  }, []);

  const addExploredNodes = useCallback((nodes: string[]) => {
    setExploredNodes(prev => {
      const next = [...prev];
      let changed = false;
      nodes.forEach(node => {
        if (!exploredNodesSet.current.has(node)) {
          exploredNodesSet.current.add(node);
          next.push(node);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, []);

  const handleWebSocketMessage = useCallback((data: WebSocketMessage) => {
    switch (data.type) {
      case 'node_explored': {
        const nodeData = data.data as NodeExploredData;
        if (nodeData.node) {
          const count = nodeData.nodesExploredAtLevel;
          const suffix = typeof count === 'number' ? ` (nodes explored at level: ${count})` : '';
          addLogMessage(`Level ${nodeData.level}: Path node ${nodeData.node}${suffix}`, 'info');
          addExploredNodes([nodeData.node]);
        }
        break;
      }
      case 'level_explored': {
        const levelData = data.data as LevelExploredData;
        if (Array.isArray(levelData.nodes) && levelData.nodes.length > 0) {
          addLogMessage(`Level ${levelData.level}: explored ${levelData.nodes.length} nodes`, 'info');
          addExploredNodes(levelData.nodes);
        }
        break;
      }
      case 'path_found': {
        const pathData = data.data as PathFoundData;
        if (pathData.path && Array.isArray(pathData.path)) {
          addLogMessage(`Path found: ${pathData.path.join(' → ')} (${pathData.length} steps)`, 'success');
          setActivePath(pathData.path);
          addExploredNodes(pathData.path);
        }
        setIsSearching(false);
        break;
      }
      case 'error': {
        const errorMessage = data.data as string;
        addLogMessage(`Error: ${errorMessage}`, 'error');
        setIsSearching(false);
        break;
      }
      default:
        addLogMessage(`Unknown message type: ${data.type}`, 'error');
    }
  }, [addExploredNodes, addLogMessage]);

  const connectAndSearch = useCallback((searchParams: SearchParams) => {
    if (wsRef.current) {
      wsRef.current.close();
    }

    exploredNodesSet.current.clear();
    setExploredNodes([]);
    setActivePath([]);
    setMessages([]);
    setIsSearching(true);

    try {
      const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
      const protocol = isHttps ? 'wss' : 'ws';
      const host = typeof window !== 'undefined' ? window.location.host : 'localhost:8080';
      const isViteDev = typeof window !== 'undefined' && window.location.port === '5173';
      const wsUrl = isViteDev ? 'ws://localhost:8080/ws' : `${protocol}://${host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        addLogMessage('Connected to pathfinding server', 'success');

        const request: WebSocketRequest = {
          startNode: searchParams.from,
          endNode: searchParams.to,
        };
        ws.send(JSON.stringify(request));
        addLogMessage(`Searching path from ${searchParams.from} to ${searchParams.to}...`, 'info');
      };

      ws.onmessage = (event) => {
        try {
          const data: WebSocketMessage = JSON.parse(event.data);
          handleWebSocketMessage(data);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
          addLogMessage('Failed to parse server message', 'error');
        }
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        addLogMessage('Connection error occurred', 'error');
        setIsSearching(false);
        setIsConnected(false);
      };

      ws.onclose = (event) => {
        setIsConnected(false);
        if (event.code !== 1000) {
          console.error('WebSocket closed unexpectedly:', event);
          addLogMessage('Connection closed unexpectedly', 'error');
        } else {
          addLogMessage('Connection closed', 'info');
        }
        setIsSearching(false);
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      addLogMessage('Failed to connect to server', 'error');
      setIsSearching(false);
      setIsConnected(false);
    }
  }, [addLogMessage, handleWebSocketMessage]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close(1000);
      wsRef.current = null;
    }
    setIsConnected(false);
    setIsSearching(false);
    setExploredNodes([]);
    setActivePath([]);
  }, []);

  return {
    messages,
    isConnected,
    isSearching,
    exploredNodes,
    activePath,
    connectAndSearch,
    disconnect
  };
};