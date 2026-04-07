import { useState, useRef } from "react";
import { api } from "../lib/api";
import type { StudentSession } from "../lib/roomTypes";

interface Props {
  initialPin?: string;
  onJoined: (session: StudentSession & { updatedAt: number }) => void;
  onBack?: () => void;
}

export function JoinRoom({ initialPin = "", onJoined, onBack }: Props) {
  const [pin, setPin] = useState(initialPin.replace(/\D/g, "").slice(0, 4));
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const pinRefs = useRef<(HTMLInputElement | null)[]>([]);

  const digits = Array.from({ length: 4 }, (_, i) => pin[i] ?? "");

  function handleDigitChange(idx: number, val: string) {
    const d = val.replace(/\D/g, "").slice(-1);
    const arr = [...digits];
    arr[idx] = d;
    setPin(arr.join(""));
    if (d && idx < 3) pinRefs.current[idx + 1]?.focus();
  }

  function handleDigitKey(idx: number, e: React.KeyboardEvent) {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      const arr = [...digits]; arr[idx - 1] = "";
      setPin(arr.join(""));
      pinRefs.current[idx - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (pasted) { setPin(pasted); pinRefs.current[Math.min(pasted.length, 3)]?.focus(); }
    e.preventDefault();
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (pin.length !== 4) { setError("Enter the full 4-digit pin"); return; }
    if (!name.trim()) { setError("Enter your name"); return; }
    setLoading(true); setError("");
    try {
      const session = await api.joinRoom(pin, name.trim(), group.trim());
      onJoined(session);
    } catch (err: any) {
      setError(err.message ?? "Could not join room");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <h1 className="text-2xl font-black text-gray-900">Join Lesson</h1>
          <p className="text-sm text-gray-500 mt-1">Enter the 4-digit pin from your teacher</p>
        </div>

        <form onSubmit={handleJoin} className="bg-white rounded-2xl shadow-xl p-6 space-y-5">
          {/* 4-digit pin */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Room Pin</label>
            <div className="flex gap-3 justify-center" onPaste={handlePaste}>
              {[0, 1, 2, 3].map((idx) => (
                <input
                  key={idx}
                  ref={(el) => { pinRefs.current[idx] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digits[idx]}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKey(idx, e)}
                  autoFocus={idx === 0 && !initialPin}
                  className={`w-14 h-16 text-center text-2xl font-black border-2 rounded-xl outline-none transition-colors bg-gray-50 ${digits[idx] ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 focus:border-blue-400"}`}
                />
              ))}
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Your Name</label>
            <input
              type="text"
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm font-medium outline-none focus:border-blue-500 transition-colors bg-gray-50"
              placeholder="e.g. Maria Papadopoulos"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              autoFocus={Boolean(initialPin)}
            />
          </div>

          {/* Class / group */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">
              Class / Group <span className="normal-case font-normal text-gray-400">(optional)</span>
            </label>
            <input
              type="text"
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm font-medium outline-none focus:border-blue-500 transition-colors bg-gray-50"
              placeholder="e.g. B2 or Group A"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              maxLength={40}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2.5 rounded-lg border border-red-100">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || pin.length !== 4 || !name.trim()}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors text-sm shadow-sm"
          >
            {loading ? "Joining…" : "Join Room →"}
          </button>
        </form>

        <p className="text-center text-xs text-gray-400 mt-4">
          Are you a teacher?{" "}
          {onBack
            ? <button onClick={onBack} className="text-blue-500 hover:underline font-medium">Back to home</button>
            : <a href="/" className="text-blue-500 hover:underline font-medium">Back to home</a>
          }
        </p>
      </div>
    </div>
  );
}
