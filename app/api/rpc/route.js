import { NextResponse } from "next/server";

// Hanya izinkan method read / simulasi / receipt yang dipakai viem publicClient di frontend.
// Transaksi write user tetap dikirim langsung lewat MetaMask (walletClient).
const ALLOWED_METHODS = new Set([
  "eth_call",
  "eth_getBalance",
  "eth_getTransactionReceipt",
  "eth_getTransactionByHash",
  "eth_blockNumber",
  "eth_chainId",
  "eth_estimateGas",
  "eth_gasPrice",
  "eth_maxPriorityFeePerGas",
  "eth_feeHistory",
  "eth_getBlockByNumber",
  "eth_getCode",
  "eth_getTransactionCount",
  "eth_getLogs",
  "net_version",
]);

function isAllowedPayload(body) {
  const items = Array.isArray(body) ? body : [body];
  if (items.length === 0 || items.length > 20) return false;
  return items.every(
    (item) =>
      item &&
      typeof item === "object" &&
      typeof item.method === "string" &&
      ALLOWED_METHODS.has(item.method),
  );
}

export async function POST(request) {
  const infuraUrl = process.env.SEPOLIA_RPC_URL?.trim();
  if (!infuraUrl) {
    return NextResponse.json(
      { error: "SEPOLIA_RPC_URL belum dikonfigurasi di server (.env)." },
      { status: 500 },
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON-RPC payload" },
      { status: 400 },
    );
  }

  if (!isAllowedPayload(body)) {
    return NextResponse.json(
      { error: "RPC method not allowed" },
      { status: 403 },
    );
  }

  try {
    const res = await fetch(infuraUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal terhubung ke Infura RPC.", detail: err?.message },
      { status: 502 },
    );
  }
}
