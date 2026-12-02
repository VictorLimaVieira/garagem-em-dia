import { useEffect, useState, type FormEvent } from "react";

interface Vehicle { id: number; name: string; make: string; model: string; year: number; plate: string | null; }
interface ServiceRecord { id: number; vehicleId: number; title: string; category: string; serviceDate: string; odometerKm: number; amount: number; notes: string; }
interface Summary { recordCount: number; total: number; latestService: string | null; }
interface VehicleForm { name: string; make: string; model: string; year: string; plate: string; }
interface RecordForm { title: string; category: string; serviceDate: string; odometerKm: string; amount: string; notes: string; }

const categories = ["Revisão", "Óleo", "Pneus", "Reparo", "Documentação", "Outro"];
function todayInput() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}
function newVehicleForm(): VehicleForm { return { name: "", make: "", model: "", year: "", plate: "" }; }
function newRecordForm(): RecordForm { return { title: "", category: "Revisão", serviceDate: todayInput(), odometerKm: "", amount: "", notes: "" }; }
function money(value: number) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value); }
function dateLabel(value: string | null) {
  if (!value) return "Ainda sem registros";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value + "T12:00:00"));
}
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");
  const response = await fetch(url, { ...init, headers });
  if (response.status === 204) return undefined as T;
  const body = await response.json() as { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Não foi possível concluir a ação.");
  return body as T;
}

export default function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [vehicleForm, setVehicleForm] = useState<VehicleForm>(newVehicleForm);
  const [recordForm, setRecordForm] = useState<RecordForm>(newRecordForm);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api<Vehicle[]>("/api/vehicles").then((data) => {
      if (!active) return;
      setVehicles(data);
      setSelectedId(data[0]?.id ?? null);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar os veículos.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (selectedId === null) { setRecords([]); setSummary(null); return; }
    let active = true;
    setError("");
    Promise.all([
      api<ServiceRecord[]>("/api/vehicles/" + selectedId + "/records"),
      api<Summary>("/api/vehicles/" + selectedId + "/summary"),
    ]).then(([items, totals]) => {
      if (active) { setRecords(items); setSummary(totals); }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar o histórico.");
    });
    return () => { active = false; };
  }, [selectedId]);

  const selected = vehicles.find((vehicle) => vehicle.id === selectedId) ?? null;

  async function submitVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const created = await api<Vehicle>("/api/vehicles", {
        method: "POST",
        body: JSON.stringify({ ...vehicleForm, year: Number(vehicleForm.year), plate: vehicleForm.plate || undefined }),
      });
      setVehicles((current) => [created, ...current]);
      setSelectedId(created.id); setVehicleForm(newVehicleForm()); setShowVehicleForm(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar.");
    } finally { setSaving(false); }
  }

  async function refreshSelected(id: number) {
    const [items, totals] = await Promise.all([
      api<ServiceRecord[]>("/api/vehicles/" + id + "/records"),
      api<Summary>("/api/vehicles/" + id + "/summary"),
    ]);
    setRecords(items); setSummary(totals);
  }

  async function submitRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (selectedId === null) return;
    setSaving(true); setError("");
    try {
      await api("/api/vehicles/" + selectedId + "/records", {
        method: "POST",
        body: JSON.stringify({
          ...recordForm, odometerKm: Number(recordForm.odometerKm),
          amount: Number(recordForm.amount.replace(",", ".")),
        }),
      });
      await refreshSelected(selectedId); setRecordForm(newRecordForm()); setShowRecordForm(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar.");
    } finally { setSaving(false); }
  }

  async function removeRecord(id: number) {
    if (selectedId === null || !window.confirm("Remover este registro de manutenção?")) return;
    setError("");
    try { await api("/api/records/" + id, { method: "DELETE" }); await refreshSelected(selectedId); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível remover."); }
  }

  const count = summary?.recordCount ?? 0;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="/" aria-label="Garagem em Dia, início">
        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
        <span>garagem<span className="brand-light">em dia</span></span>
      </a>
      <span className="topbar-note">SEU HISTÓRICO, BEM CUIDADO</span>
    </header>

    <main className="page">
      <section className="intro">
        <div><p className="eyebrow">CONTROLE DO VEÍCULO</p><h1>Manutenção sem perder o fio.</h1><p className="intro-copy">Serviços, quilometragem e gastos reunidos em um só lugar.</p></div>
        <button className="button button-dark" type="button" onClick={() => { setShowVehicleForm(!showVehicleForm); setError(""); }}>
          <span aria-hidden="true">＋</span> Novo veículo
        </button>
      </section>

      {error && <div className="notice" role="alert"><span>{error}</span><button onClick={() => setError("")} aria-label="Fechar aviso">×</button></div>}

      {showVehicleForm && <section className="form-card vehicle-form-card">
        <div className="form-heading"><div><p className="eyebrow">NA SUA GARAGEM</p><h2>Adicionar veículo</h2></div><button className="text-button" type="button" onClick={() => setShowVehicleForm(false)}>Fechar</button></div>
        <form className="vehicle-form" onSubmit={submitVehicle}>
          <label>Como você chama o veículo?<input required minLength={2} maxLength={60} placeholder="Ex.: Meu carro" value={vehicleForm.name} onChange={(e) => setVehicleForm({ ...vehicleForm, name: e.target.value })} /></label>
          <label>Marca<input required minLength={2} maxLength={40} placeholder="Ex.: Honda" value={vehicleForm.make} onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })} /></label>
          <label>Modelo<input required maxLength={50} placeholder="Ex.: Fit" value={vehicleForm.model} onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })} /></label>
          <label>Ano<input required type="number" min="1950" max={new Date().getFullYear() + 1} placeholder="2020" value={vehicleForm.year} onChange={(e) => setVehicleForm({ ...vehicleForm, year: e.target.value })} /></label>
          <label>Placa <span className="optional">(opcional)</span><input maxLength={12} placeholder="ABC1D23" value={vehicleForm.plate} onChange={(e) => setVehicleForm({ ...vehicleForm, plate: e.target.value })} /></label>
          <div className="form-actions"><button className="button button-dark" disabled={saving}>{saving ? "Salvando..." : "Salvar veículo"}</button></div>
        </form>
      </section>}

      {loading ? <div className="loading-state">Carregando sua garagem…</div> :
        vehicles.length === 0 ? <section className="empty-garage">
          <div className="empty-illustration" aria-hidden="true"><span className="road-line" /><span className="car-shape" /></div>
          <p className="eyebrow">COMECE POR AQUI</p><h2>Sua garagem ainda está vazia.</h2>
          <p>Cadastre um veículo para começar a guardar os serviços feitos nele.</p>
          <button className="button button-dark" onClick={() => setShowVehicleForm(true)}>Adicionar primeiro veículo</button>
        </section> : selected && <div className="workspace">
          <aside className="vehicle-rail">
            <div className="rail-heading"><span className="eyebrow">VEÍCULOS</span><span className="vehicle-count">{vehicles.length}</span></div>
            <div className="vehicle-list">{vehicles.map((vehicle) => <button
              className={vehicle.id === selectedId ? "vehicle-option selected" : "vehicle-option"}
              key={vehicle.id} onClick={() => setSelectedId(vehicle.id)} aria-pressed={vehicle.id === selectedId}>
              <span className="vehicle-icon">{vehicle.make[0]?.toUpperCase()}</span>
              <span className="vehicle-option-copy"><strong>{vehicle.name}</strong><span>{vehicle.make} {vehicle.model}</span></span><span className="vehicle-chevron">›</span>
            </button>)}</div>
            <p className="rail-footnote">Os dados ficam salvos neste computador.</p>
          </aside>

          <section className="dashboard">
            <div className="vehicle-header">
              <div><p className="eyebrow">{selected.make.toUpperCase()} · {selected.year}</p><h2>{selected.name}</h2><p className="vehicle-subtitle">{selected.model}{selected.plate ? " · " + selected.plate : ""}</p></div>
              <button className="button button-outline" onClick={() => { setShowRecordForm(!showRecordForm); setError(""); }}><span>＋</span> Registrar serviço</button>
            </div>

            <div className="stats-grid">
              <article className="stat-card stat-highlight"><p>Gasto registrado</p><strong>{money(summary?.total ?? 0)}</strong><span>desde o primeiro registro</span></article>
              <article className="stat-card"><p>Serviços</p><strong>{String(count).padStart(2, "0")}</strong><span>no histórico</span></article>
              <article className="stat-card"><p>Última manutenção</p><strong className="stat-date">{summary?.latestService ? dateLabel(summary.latestService) : "—"}</strong><span>{summary?.latestService ? "data do último serviço" : "nenhum serviço registrado"}</span></article>
            </div>

            {showRecordForm && <section className="form-card record-form-card">
              <div className="form-heading"><div><p className="eyebrow">HISTÓRICO</p><h2>Novo serviço</h2></div><button className="text-button" onClick={() => setShowRecordForm(false)}>Fechar</button></div>
              <form className="record-form" onSubmit={submitRecord}>
                <label className="field-wide">O que foi feito?<input required minLength={2} maxLength={100} placeholder="Ex.: Troca de óleo e filtro" value={recordForm.title} onChange={(e) => setRecordForm({ ...recordForm, title: e.target.value })} /></label>
                <label>Tipo de serviço<select value={recordForm.category} onChange={(e) => setRecordForm({ ...recordForm, category: e.target.value })}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Data<input required type="date" value={recordForm.serviceDate} onChange={(e) => setRecordForm({ ...recordForm, serviceDate: e.target.value })} /></label>
                <label>Quilometragem<div className="input-suffix"><input required type="number" min="0" max="2000000" placeholder="45000" value={recordForm.odometerKm} onChange={(e) => setRecordForm({ ...recordForm, odometerKm: e.target.value })} /><span>km</span></div></label>
                <label>Valor<div className="input-prefix"><span>R$</span><input required type="number" min="0.01" step="0.01" placeholder="0,00" value={recordForm.amount} onChange={(e) => setRecordForm({ ...recordForm, amount: e.target.value })} /></div></label>
                <label className="field-wide">Observações <span className="optional">(opcional)</span><textarea rows={2} maxLength={500} placeholder="Peças trocadas, oficina, garantia..." value={recordForm.notes} onChange={(e) => setRecordForm({ ...recordForm, notes: e.target.value })} /></label>
                <div className="form-actions field-wide"><button className="button button-dark" disabled={saving}>{saving ? "Salvando..." : "Salvar serviço"}</button></div>
              </form>
            </section>}

            <section className="history-section">
              <div className="section-heading"><div><p className="eyebrow">ANOTAÇÕES DA GARAGEM</p><h2>Histórico de serviços</h2></div><span className="history-total">{count} {count === 1 ? "registro" : "registros"}</span></div>
              {records.length === 0 ? <div className="empty-history"><div className="empty-history-mark">＋</div><div><strong>Nenhum serviço por aqui ainda.</strong><p>Quando fizer a próxima manutenção, registre os detalhes aqui.</p></div></div> :
                <div className="record-list">{records.map((record) => <article className="record-row" key={record.id}>
                  <span className="record-dot" /><div className="record-date"><strong>{dateLabel(record.serviceDate)}</strong><span>{record.odometerKm.toLocaleString("pt-BR")} km</span></div>
                  <div className="record-description"><strong>{record.title}</strong><span>{record.category}</span>{record.notes && <p>{record.notes}</p>}</div>
                  <strong className="record-amount">{money(record.amount)}</strong>
                  <button className="delete-button" onClick={() => removeRecord(record.id)} aria-label={"Remover " + record.title} title="Remover registro">×</button>
                </article>)}</div>}
            </section>
          </section>
        </div>}
    </main>
    <footer className="footer"><span>GARAGEM EM DIA</span><span>Feito para manter as coisas em ordem.</span></footer>
  </div>;
}
