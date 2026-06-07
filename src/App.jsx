import TryOnDashboard from "./components/TryOnDashboard";

export default function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 p-4">
        <h1 className="text-2xl font-bold text-center">
          AI Virtual Try-On Studio
        </h1>
      </header>

      <TryOnDashboard />
    </div>
  );
}