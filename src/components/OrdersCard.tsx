import { useEffect, useState } from 'react';
import { Check, Heart, Pencil, Plus, X } from 'lucide-react';
import { loadOrders, saveOrders, type CustomFanOrder } from '@/lib/modelSubscriptions';
import { safeTrim } from '@/lib/strings';
import { subscribe } from '@/lib/snapshotStore';

interface OrdersCardProps {
  creatorId: string;
}

function OrderForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: CustomFanOrder;
  onSubmit: (order: CustomFanOrder) => void;
  onCancel: () => void;
}) {
  const [fanName, setFanName] = useState(initial.fanName);
  const [platform, setPlatform] = useState(initial.platform);
  const [tier, setTier] = useState<CustomFanOrder['tier']>(initial.tier);
  const [tag, setTag] = useState(initial.tag);
  const [request, setRequest] = useState(initial.request);
  const [price, setPrice] = useState(initial.price);
  const [dueDate, setDueDate] = useState(initial.dueDate);

  return (
    <div className="rounded-lg border border-[#FF1493]/40 bg-[#FF1493]/5 p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={fanName}
          onChange={(e) => setFanName(e.target.value)}
          placeholder="Fan name / username"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <input
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          placeholder="Platform (e.g. OnlyFans)"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value as CustomFanOrder['tier'])}
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none transition-colors focus:border-[#FF1493]/60"
        >
          <option value="VIP">VIP</option>
          <option value="Whale">Whale</option>
        </select>
        <input
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price ($) — e.g. 75 or $75"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="Custom tag / category (optional)"
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none transition-colors focus:border-[#FF1493]/60"
        />
      </div>
      <textarea
        value={request}
        onChange={(e) => setRequest(e.target.value)}
        rows={3}
        placeholder="Order description — the agreed custom request"
        className="mt-2 w-full resize-none rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-[#666666] outline-none transition-colors focus:border-[#FF1493]/60"
      />
      <div className="mt-2 flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#CCCCCC] transition-colors hover:border-white/25 hover:text-white"
        >
          <X size={13} />
        </button>
        <button
          onClick={() =>
            onSubmit({
              ...initial,
              fanName: safeTrim(fanName),
              platform: safeTrim(platform),
              tier,
              tag: safeTrim(tag),
              request: safeTrim(request),
              price: safeTrim(price),
              dueDate: safeTrim(dueDate),
            })
          }
          disabled={!safeTrim(fanName) || !safeTrim(request) || !safeTrim(price)}
          className="rounded-lg bg-[#FF1493] px-2.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Check size={13} />
        </button>
      </div>
    </div>
  );
}

export default function OrdersCard({ creatorId }: OrdersCardProps) {
  const id = safeTrim(creatorId);
  const [orders, setOrders] = useState<CustomFanOrder[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    if (!id) {
      setOrders(null);
      return;
    }
    const rebuild = () => {
      setOrders(loadOrders(id));
    };
    rebuild();
    const unsubscribe = subscribe(rebuild);
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key.startsWith('minicookies_')) rebuild();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, [id]);

  if (!id) return null;

  const list = orders ?? [];
  const now = () => new Date().toISOString();
  const blank = (): CustomFanOrder => ({
    id: `order-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    fanName: '',
    platform: 'OnlyFans',
    tier: 'VIP',
    request: '',
    price: '',
    tag: '',
    dueDate: '',
    completed: false,
    created_at: now(),
  });

  const persist = (next: CustomFanOrder[]) => {
    if (!saveOrders(id, next)) {
      setSaveError(true);
      return false;
    }
    setSaveError(false);
    setOrders(next);
    return true;
  };

  const blankOrder = blank();

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Heart size={18} style={{ color: '#FF1493' }} />
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-white">Custom Fan Orders</h3>
          <p className="mt-0.5 text-xs text-[#888888]">
            {list.length === 0
              ? 'Create custom orders with a price — the model sees them read-only on her Custom Fan Orders page.'
              : list.length + (list.length === 1 ? ' order' : ' orders') + ' sent to this model.'}
          </p>
        </div>
        <button
          onClick={() => setAdding((value) => !value)}
          className="ml-auto flex items-center gap-1.5 rounded-lg bg-[#FF1493] px-3 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus size={13} /> Add Order
        </button>
      </div>

      <div className="rounded-xl border border-white/5 bg-black/40 p-4">
        {adding && (
          <div className="mb-3">
            <OrderForm
              initial={blankOrder}
              onCancel={() => setAdding(false)}
              onSubmit={(order) => {
                if (persist([order, ...list])) setAdding(false);
              }}
            />
          </div>
        )}

        {list.length === 0 && !adding ? (
          <p className="rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm text-[#666666]">
            No custom fan orders yet
          </p>
        ) : (
          <div className="space-y-2">
            {list.map((order) =>
              editingId === order.id ? (
                <OrderForm
                  key={order.id}
                  initial={order}
                  onCancel={() => setEditingId('')}
                  onSubmit={(updated) => {
                    if (persist(list.map((entry) => (entry.id === updated.id ? updated : entry)))) setEditingId('');
                  }}
                />
              ) : (
                <div key={order.id} className="rounded-lg bg-white/5 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-xs font-semibold text-white">
                      {safeTrim(order.fanName) || 'Unnamed fan'}
                      {safeTrim(order.price) ? ' · ' + order.price : ''}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => setEditingId(order.id)}
                        aria-label="Edit order"
                        className="rounded p-1 text-[#888888] transition-colors hover:text-white"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        onClick={() => {
                          persist(list.filter((entry) => entry.id !== order.id));
                        }}
                        aria-label="Delete order"
                        className="rounded p-1 text-[#888888] transition-colors hover:text-red-400"
                      >
                        <X size={13} />
                      </button>
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-[#888888]">
                      {safeTrim(order.platform) || 'OnlyFans'}
                    </span>
                    <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-[#888888]">
                      {order.tier}
                    </span>
                    {safeTrim(order.tag) && (
                      <span className="rounded-full border border-[#FF1493]/30 bg-[#FF1493]/10 px-2 py-0.5 text-[10px] font-semibold text-[#FF1493]">
                        {order.tag}
                      </span>
                    )}
                    {safeTrim(order.dueDate) && (
                      <span className="text-[10px] text-[#666666]">Due {order.dueDate}</span>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-white">{order.request}</p>
                </div>
              )
            )}
          </div>
        )}

        {saveError && (
          <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Your device storage is full — this change could not be saved.
          </p>
        )}
      </div>
    </div>
  );
}
