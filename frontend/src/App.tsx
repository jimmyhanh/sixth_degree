import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SearchBar } from './components/SearchBar';
import { LogViewer } from './components/LogViewer';
import { NetworkVisualization } from './components/NetworkVisualization';
import { useWebSocket } from './hooks/useWebSocket';
import { Person, SearchParams } from './types';
import { LayoutDashboard, Users, Sparkles, ShieldCheck, MapPin } from 'lucide-react';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000,   // 10 minutes
    },
  },
});

function AppContent() {
  const [startPerson, setStartPerson] = useState<Person | null>(null);
  const [endPerson, setEndPerson] = useState<Person | null>(null);
  
  const {
    messages,
    isConnected,
    isSearching,
    exploredNodes,
    activePath,
    connectAndSearch,
    disconnect
  } = useWebSocket();

  const handleSearch = () => {
    if (!startPerson || !endPerson) return;

    const searchParams: SearchParams = {
      from: startPerson.name,
      to: endPerson.name
    };

    connectAndSearch(searchParams);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  // Force page to scroll to the top on reload (fixes bug where page focuses on network visualization on reload)
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="absolute inset-x-0 top-0 h-96 bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.2),_transparent_35%),radial-gradient(circle_at_top_right,_rgba(34,197,94,0.18),_transparent_35%)]" />
      <div className="relative mx-auto grid max-w-[1560px] gap-6 px-6 py-8 lg:px-8">
        <header className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-6 shadow-2xl shadow-slate-950/40 backdrop-blur-xl">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm uppercase tracking-[0.35em] text-cyan-400/90">Sixth Degree</p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Discover connections like a modern dashboard.
              </h1>
              <p className="mt-4 text-base leading-7 text-slate-400 sm:text-lg">
                A clean, Berlin-inspired dashboard layout built for people search, path tracing, and visualization in one fast interface.
              </p>
            </div>

            <div className="grid w-full gap-4 sm:grid-cols-2 xl:w-auto xl:grid-cols-1">
              <div className="rounded-3xl border border-slate-800 bg-slate-950/85 p-5 shadow-xl shadow-slate-950/20">
                <p className="text-xs uppercase tracking-[0.32em] text-slate-500">Connection health</p>
                <p className="mt-3 text-3xl font-semibold text-white">{isConnected ? 'Live' : 'Offline'}</p>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-950/85 p-5 shadow-xl shadow-slate-950/20">
                <p className="text-xs uppercase tracking-[0.32em] text-slate-500">Recent events</p>
                <p className="mt-3 text-3xl font-semibold text-white">{messages.length}</p>
              </div>
            </div>
          </div>
        </header>

        <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
          <aside className="space-y-6">
            <div className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-6 shadow-2xl shadow-slate-950/20">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.32em] text-emerald-400/90">Navigation</p>
                  <h2 className="mt-3 text-2xl font-semibold text-white">Control panel</h2>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-300">
                  <LayoutDashboard className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-8 space-y-3 text-sm">
                {[
                  { label: 'Overview', icon: MapPin },
                  { label: 'People', icon: Users },
                  { label: 'Connections', icon: Sparkles },
                  { label: 'Security', icon: ShieldCheck },
                ].map((item) => (
                  <button
                    key={item.label}
                    className="flex w-full items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-left text-slate-300 transition hover:border-cyan-400/50 hover:bg-slate-900"
                  >
                    <item.icon className="h-4 w-4 text-cyan-400" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-6 shadow-2xl shadow-slate-950/20">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.32em] text-slate-500">Dataset</p>
                  <p className="mt-2 text-lg font-semibold text-white">Wikipedia mentions</p>
                </div>
                <Users className="h-6 w-6 text-slate-300" />
              </div>
              <p className="mt-5 text-sm leading-6 text-slate-400">
                Search uses server-side matching and live websocket updates for pathfinding through the current graph.
              </p>
            </div>
          </aside>

          <main className="space-y-6">
            <section className="grid gap-6 xl:grid-cols-[1.45fr_0.55fr]">
              <SearchBar
                startPerson={startPerson}
                endPerson={endPerson}
                onStartPersonChange={setStartPerson}
                onEndPersonChange={setEndPerson}
                onSearch={handleSearch}
                isSearching={isSearching}
              />
              <LogViewer messages={messages} isConnected={isConnected} />
            </section>

            <section className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-6 shadow-2xl shadow-slate-950/20">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.32em] text-slate-500">Visualization</p>
                  <h2 className="text-2xl font-semibold text-white">Connection graph</h2>
                </div>
                <div className="rounded-3xl border border-slate-800 bg-slate-950/80 px-4 py-2 text-sm text-slate-300">
                  Path length: {activePath.length || 0}
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-[1.75rem] border border-slate-800 bg-slate-950/80 p-4">
                <NetworkVisualization
                  activePath={activePath}
                  exploredNodes={exploredNodes}
                  startPersonId={startPerson?.name}
                  endPersonId={endPerson?.name}
                />
              </div>
            </section>

            <footer className="rounded-[2rem] border border-slate-800 bg-slate-900/95 p-6 text-slate-400 shadow-2xl shadow-slate-950/10">
              <p className="text-sm leading-6">
                Modernized dashboard styling gives the app a clean Berlin-inspired product look, with stronger contrast, card-based panels, and a more professional workspace feel.
              </p>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}

export default App;