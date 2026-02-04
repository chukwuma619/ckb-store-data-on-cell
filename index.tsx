import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  buildMessageTx,
  capacityOf,
  generateAccountFromPrivateKey,
  readOnChainMessage,
  shannonToCKB,
} from "./lib";
import { Script } from "@ckb-ccc/core";
import "./styles.css";

const container = document.getElementById("root");
const root = createRoot(container!);
root.render(<App />);

export function App() {
  const [privKey, setPrivKey] = useState("");
  const [privKeyTouched, setPrivKeyTouched] = useState(false);
  const [fromAddr, setFromAddr] = useState("");
  const [fromLock, setFromLock] = useState<Script>();
  const [balance, setBalance] = useState("0");

  const [message, setMessage] = useState("hello common knowledge base!");
  const [txHash, setTxHash] = useState("");
  const [readTxHash, setReadTxHash] = useState("");

  const [writeLoading, setWriteLoading] = useState(false);
  const [readLoading, setReadLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [readResult, setReadResult] = useState<string | null>(null);

  const privKeyValid = /^0x[0-9a-fA-F]{64}$/.test(privKey);
  const showPrivKeyError = privKeyTouched && privKey.length > 0 && !privKeyValid;

  useEffect(() => {
    const updateFromInfo = async () => {
      if (!privKeyValid) return;
      try {
        const { lockScript, address } = await generateAccountFromPrivateKey(privKey);
        const capacity = await capacityOf(address);
        setFromAddr(address);
        setFromLock(lockScript);
        setBalance(shannonToCKB(capacity).toString());
      } catch (e) {
        setStatus({ type: "error", text: e instanceof Error ? e.message : "Failed to load account" });
      }
    };
    updateFromInfo();
  }, [privKey, privKeyValid]);

  const onInputPrivKey = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPrivKey(e.target.value);
    setPrivKeyTouched(true);
    setStatus(null);
  };

  const handleWrite = async () => {
    if (!privKeyValid || !message.trim()) return;
    setWriteLoading(true);
    setStatus(null);
    setReadResult(null);
    try {
      const hash = await buildMessageTx(message.trim(), privKey);
      setTxHash(hash);
      setReadTxHash(hash);
      setStatus({ type: "success", text: `Transaction sent. Hash: ${hash}` });
    } catch (e) {
      setStatus({
        type: "error",
        text: e instanceof Error ? e.message : "Failed to send transaction",
      });
    } finally {
      setWriteLoading(false);
    }
  };

  const handleRead = async () => {
    const hash = readTxHash.trim();
    if (!hash) return;
    setReadLoading(true);
    setStatus(null);
    setReadResult(null);
    try {
      const msg = await readOnChainMessage(hash);
      setReadResult(msg);
      setStatus({ type: "success", text: "Message read successfully." });
    } catch (e) {
      setStatus({
        type: "error",
        text: e instanceof Error ? e.message : "Failed to read cell",
      });
    } finally {
      setReadLoading(false);
    }
  };

  const enabledWrite = +balance > 0 && message.trim().length > 0 && privKeyValid && !writeLoading;
  const enabledRead = readTxHash.trim().length > 0 && !readLoading;

  return (
    <div className="app">
      <h1>Store Data on Cell</h1>
      <p className="subtitle">Write and read UTF-8 data on CKB cells</p>

      <section className="card">
        <h2>Account</h2>
        <label htmlFor="private-key">Private key (0x + 64 hex chars)</label>
        <input
          id="private-key"
          type="password"
          value={privKey}
          onChange={onInputPrivKey}
          onBlur={() => setPrivKeyTouched(true)}
          placeholder="0x..."
          className={showPrivKeyError ? "input-error" : ""}
        />
        {showPrivKeyError && (
          <p className="error-text">Invalid: must be 0x followed by 64 hex characters</p>
        )}
        {privKeyValid && (
          <ul className="info-list">
            <li><strong>Address:</strong> <code>{fromAddr || "…"}</code></li>
            <li><strong>Lock script:</strong> <pre>{JSON.stringify(fromLock, null, 2)}</pre></li>
            <li><strong>Balance:</strong> {balance} CKB</li>
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Write</h2>
        <label htmlFor="message">Message to store on-chain</label>
        <input
          id="message"
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Your message..."
        />
        <p className="hint">Tx fee: ~0.001 CKB</p>
        <button
          className="btn btn-primary"
          disabled={!enabledWrite}
          onClick={handleWrite}
        >
          {writeLoading ? "Sending…" : "Write"}
        </button>
      </section>

      {status && (
        <div className={`status status-${status.type}`} role="alert">
          {status.text}
        </div>
      )}

      <section className="card">
        <h2>Read</h2>
        <label htmlFor="read-tx-hash">Transaction hash (from Write or any past tx)</label>
        <input
          id="read-tx-hash"
          type="text"
          value={readTxHash}
          onChange={(e) => setReadTxHash(e.target.value)}
          placeholder="0x..."
        />
        <button
          className="btn btn-secondary"
          disabled={!enabledRead}
          onClick={handleRead}
        >
          {readLoading ? "Reading…" : "Read"}
        </button>
        {txHash && (
          <p className="hint">Last written tx: <code className="tx-hash">{txHash}</code></p>
        )}
        {readResult !== null && (
          <div className="read-result">
            <strong>On-chain message:</strong>
            <blockquote>{readResult}</blockquote>
          </div>
        )}
      </section>
    </div>
  );
}
