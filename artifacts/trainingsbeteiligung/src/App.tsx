import { useEffect, useMemo, useState } from 'react';
import {
  Activity, Archive, BarChart3, CalendarDays, ChevronLeft, ChevronRight,
  Download, Menu, Plus, Settings, Shield, Trash2, Users, X, Shuffle,
} from 'lucide-react';

type Status = 'present' | 'excused' | 'unexcused' | 'injured';
type TestResult = { id: string; date: string; value: number; note: string };
type PerformanceTest = { id: string; name: string; unit: 'time'|'meters'|'seconds'|'number'; lowerIsBetter: boolean };
type Player = { id: string; name: string; activeFrom: string; activeTo: string; performance?: Record<string, TestResult[]> };
type GameForm = { name: string; teamCount: 2|3; assignments: Record<string,1|2|3> };
type Training = { id: string; date: string; note: string; attendance: Record<string, Status>; teamAssignments?: Record<string,1|2|3>; gameForms?: [GameForm,GameForm] };
type Team = { id: string; name: string; season: string; start: string; end: string; archived: boolean; players: Player[]; trainings: Training[]; performanceTests?: PerformanceTest[] };
type Data = { teams: Team[]; selectedTeamId: string };
type View = 'dashboard' | 'calendar' | 'players' | 'ranking' | 'performance' | 'archive';

const uid = () => crypto.randomUUID();
const iso = (date: Date) => date.toISOString().slice(0, 10);
const fmt = (date: string) => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${date}T12:00:00`));
const monthName = (date: Date) => new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' }).format(date);
const activeOn = (p: Player, date: string) => p.activeFrom <= date && (!p.activeTo || p.activeTo >= date);

const createInitial = (): Data => {
  const id = uid();
  return { teams: [{ id, name: 'Neue Mannschaft', season: 'Saison 2026/27', start: '2026-07-01', end: '2027-06-30', archived: false, players: [], trainings: [], performanceTests: [] }], selectedTeamId: id };
};

function usePersistentData() {
  const [data, setData] = useState<Data>(() => {
    try { const saved = localStorage.getItem('trainingsbeteiligung-v2'); return saved ? JSON.parse(saved) : createInitial(); }
    catch { return createInitial(); }
  });
  useEffect(() => localStorage.setItem('trainingsbeteiligung-v2', JSON.stringify(data)), [data]);
  return [data, setData] as const;
}

const nav = [
  { id: 'dashboard', label: 'Übersicht', icon: Activity },
  { id: 'calendar', label: 'Kalender', icon: CalendarDays },
  { id: 'players', label: 'Spieler', icon: Users },
  { id: 'ranking', label: 'Rangliste', icon: BarChart3 },
  { id: 'performance', label: 'Leistung', icon: Activity },
  { id: 'archive', label: 'Archiv', icon: Archive },
] as const;

function App() {
  const [data, setData] = usePersistentData();
  const [view, setView] = useState<View>('dashboard');
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState<'training'|'player'|'team'|'settings'|'teamBuilder'|null>(null);
  const [trainingDate, setTrainingDate] = useState('');
  const [editingTraining, setEditingTraining] = useState<Training | null>(null);
  const [teamBuilderTraining, setTeamBuilderTraining] = useState<Training | null>(null);
  const [performancePlayer, setPerformancePlayer] = useState<Player | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [toast, setToast] = useState('');
  const team = data.teams.find(t => t.id === data.selectedTeamId) ?? data.teams[0];
  const notify = (s: string) => { setToast(s); setTimeout(() => setToast(''), 2500); };
  const updateTeam = (fn: (t: Team) => Team) => setData(d => ({ ...d, teams: d.teams.map(t => t.id === team.id ? fn(t) : t) }));
  const openTraining = (date: string, existing?: Training) => { setTrainingDate(date); setEditingTraining(existing ?? null); setModal('training'); };
  const title = nav.find(n => n.id === view)?.label;

  if (!team) return null;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <div className="brand"><span className="brand-mark"><Shield size={22}/></span><div><strong>Trainings</strong><span>beteiligung</span></div><button className="icon-btn close-nav" onClick={() => setMobileNav(false)}><X/></button></div>
        <div className="team-label">MANNSCHAFT</div>
        <select className="team-select" value={team.id} onChange={e => setData(d => ({...d, selectedTeamId:e.target.value}))}>
          {data.teams.filter(t => !t.archived).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <nav>{nav.map(({id,label,icon:Icon}) => <button key={id} className={view===id?'active':''} onClick={()=>{setView(id);setMobileNav(false)}}><Icon size={20}/>{label}</button>)}</nav>
        <div className="sidebar-bottom"><button onClick={()=>setModal('settings')}><Settings size={20}/> Einstellungen</button><div className="season-chip"><span>AKTUELLE SAISON</span><strong>{team.season}</strong><small>{fmt(team.start)} – {fmt(team.end)}</small></div></div>
      </aside>
      {mobileNav && <div className="scrim" onClick={()=>setMobileNav(false)}/>}
      <main>
        <header><button className="icon-btn menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div><h1>{title}</h1><p>{team.name} · {team.season}</p></div><button className="primary desktop-action" onClick={()=>openTraining(iso(new Date()))}><Plus size={20}/> Training erfassen</button></header>
        <div className="content">
          {view==='dashboard' && <Dashboard team={team} onOpen={openTraining} onNavigate={setView}/>}
          {view==='calendar' && <CalendarView team={team} onOpen={openTraining}/>}
          {view==='players' && <PlayersView team={team} onAdd={()=>setModal('player')} updateTeam={updateTeam} notify={notify} onPerformance={p=>setPerformancePlayer(p)} onEdit={p=>{setEditingPlayer(p);setModal('player')}}/>}
          {view==='ranking' && <Ranking team={team}/>} 
          {view==='performance' && <PerformanceView team={team} updateTeam={updateTeam} notify={notify}/>} 
          {view==='archive' && <ArchiveView data={data} team={team} setData={setData} notify={notify}/>}
        </div>
      </main>
      <button className="fab" onClick={()=>openTraining(iso(new Date()))}><Plus/> <span>Training</span></button>
      {modal==='training' && <TrainingModal team={team} date={trainingDate} training={editingTraining??teamBuilderTraining} close={()=>setModal(null)} save={tr=>{updateTeam(t=>({...t,trainings: editingTraining?t.trainings.map(x=>x.id===tr.id?tr:x):[...t.trainings,tr]}));setTeamBuilderTraining(null);setModal(null);notify(editingTraining?'Training aktualisiert':'Training gespeichert');}} remove={editingTraining?()=>{if(confirm('Training wirklich löschen?')){updateTeam(t=>({...t,trainings:t.trainings.filter(x=>x.id!==editingTraining.id)}));setModal(null);notify('Training gelöscht');}}:undefined} onTeams={(tr)=>{setTeamBuilderTraining(tr);setModal('teamBuilder')}}/>}
      {modal==='teamBuilder' && teamBuilderTraining && <TeamBuilder team={team} training={teamBuilderTraining} close={()=>setModal('training')} save={tr=>{setTeamBuilderTraining(tr);updateTeam(t=>({...t,trainings:t.trainings.some(x=>x.id===tr.id)?t.trainings.map(x=>x.id===tr.id?tr:x):[...t.trainings,tr]}));setEditingTraining(tr);setTrainingDate(tr.date);setModal('training');notify('Teamaufteilung gespeichert');}}/>}
      {modal==='player' && <PlayerModal team={team} player={editingPlayer} close={()=>{setEditingPlayer(null);setModal(null)}} save={p=>{updateTeam(t=>({...t,players:editingPlayer?t.players.map(x=>x.id===p.id?p:x):[...t.players,p]}));setEditingPlayer(null);setModal(null);notify(editingPlayer?'Spieler geändert':'Spieler hinzugefügt');}}/>}
      {modal==='settings' && <SettingsModal team={team} data={data} close={()=>setModal(null)} updateTeam={updateTeam} setData={setData} notify={notify}/>}
      {performancePlayer && <PerformancePlayerModal team={team} player={performancePlayer} close={()=>setPerformancePlayer(null)} updateTeam={updateTeam} notify={notify}/>} 
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function stats(team: Team) {
  const possible = team.trainings.reduce((sum,tr)=>sum+team.players.filter(p=>activeOn(p,tr.date)).length,0);
  const present = team.trainings.reduce((sum,tr)=>sum+team.players.filter(p=>activeOn(p,tr.date)&&tr.attendance[p.id]!=='excused'&&tr.attendance[p.id]!=='unexcused'&&tr.attendance[p.id]!=='injured').length,0);
  return { count:team.trainings.length, avg:team.trainings.length?present/team.trainings.length:0, rate:possible?present/possible*100:0 };
}
function Dashboard({team,onOpen,onNavigate}:{team:Team;onOpen:(d:string,t?:Training)=>void;onNavigate:(v:View)=>void}) {
  const s=stats(team), recent=[...team.trainings].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  return <><section className="hero"><div><span className="eyebrow">SCHNELLERFASSUNG</span><h2>Bereit fürs nächste Training?</h2><p>Alle aktiven Spieler sind automatisch als anwesend markiert. Du änderst nur die Ausnahmen.</p></div><button onClick={()=>onOpen(iso(new Date()))}><Plus/> Training heute erfassen</button></section>
    <div className="stat-grid"><Stat label="TRAININGSEINHEITEN" value={String(s.count)} sub={`seit ${fmt(team.start)}`} icon={<CalendarDays/>}/><Stat label="Ø TEILNEHMER" value={s.avg.toFixed(1).replace('.',',')} sub={`von ${team.players.filter(p=>activeOn(p,iso(new Date()))).length} aktiven Spielern`} icon={<Users/>}/><Stat label="BETEILIGUNGSQUOTE" value={`${s.rate.toFixed(1).replace('.',',')} %`} sub="gesamte Saison" icon={<BarChart3/>} accent/></div>
    <section className="panel"><div className="panel-head"><div><h3>Letzte Trainingseinheiten</h3><p>Schneller Überblick über die jüngsten Termine</p></div><button className="link" onClick={()=>onNavigate('calendar')}>Alle im Kalender →</button></div>
      <div className="training-list">{recent.map(tr=><TrainingRow key={tr.id} team={team} tr={tr} onClick={()=>onOpen(tr.date,tr)}/>)}{!recent.length&&<Empty text="Noch keine Trainingseinheit erfasst."/>}</div></section></>;
}
function Stat({label,value,sub,icon,accent=false}:{label:string;value:string;sub:string;icon:React.ReactNode;accent?:boolean}){return <div className={`stat ${accent?'accent':''}`}><div className="stat-icon">{icon}</div><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>}
function TrainingRow({team,tr,onClick}:{team:Team;tr:Training;onClick:()=>void}) { const act=team.players.filter(p=>activeOn(p,tr.date));const present=act.filter(p=>(tr.attendance[p.id]??'present')==='present').length; const rate=act.length?present/act.length*100:0;return <button className="training-row" onClick={onClick}><div className="date-badge"><strong>{new Date(tr.date+'T12:00:00').getDate()}</strong><span>{new Intl.DateTimeFormat('de-DE',{month:'short'}).format(new Date(tr.date+'T12:00:00')).replace('.','')}</span></div><div className="row-main"><strong>{new Intl.DateTimeFormat('de-DE',{weekday:'long'}).format(new Date(tr.date+'T12:00:00'))}</strong><span>{tr.note||'Mannschaftstraining'}</span></div><div className="att"><strong>{present}<span> / {act.length}</span></strong><small>Teilnehmer</small></div><div className="rate"><strong>{rate.toFixed(0)} %</strong><div><i style={{width:`${rate}%`}}/></div></div><ChevronRight/></button>}

function CalendarView({team,onOpen}:{team:Team;onOpen:(d:string,t?:Training)=>void}) {
  const [cursor,setCursor]=useState(()=>new Date(2026,8,1));
  const year=cursor.getFullYear(),month=cursor.getMonth(),first=new Date(year,month,1),pad=(first.getDay()+6)%7,days=new Date(year,month+1,0).getDate();
  const cells=[...Array(pad).fill(null),...Array.from({length:days},(_,i)=>i+1)];
  return <section className="panel calendar-panel"><div className="calendar-head"><button className="icon-btn" onClick={()=>setCursor(new Date(year,month-1,1))}><ChevronLeft/></button><h2>{monthName(cursor)}</h2><button className="icon-btn" onClick={()=>setCursor(new Date(year,month+1,1))}><ChevronRight/></button></div><div className="week">{['Mo','Di','Mi','Do','Fr','Sa','So'].map(x=><b key={x}>{x}</b>)}</div><div className="calendar-grid">{cells.map((day,i)=>{if(!day)return <span key={i}/>;const date=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,tr=team.trainings.find(t=>t.date===date);return <button key={date} className={`${tr?'has-training':''} ${date===iso(new Date())?'today':''}`} onClick={()=>onOpen(date,tr)}><span>{day}</span>{tr&&<><i/><small>{team.players.filter(p=>activeOn(p,date)&&(tr.attendance[p.id]??'present')==='present').length} TN</small></>}</button>})}</div><p className="calendar-hint"><span/> Training vorhanden · Datum antippen, um eine Einheit anzulegen oder zu bearbeiten</p></section>
}

function playerStats(team:Team,p:Player){const trs=team.trainings.filter(t=>activeOn(p,t.date));const actual=trs.filter(t=>(t.attendance[p.id]??'present')==='present').length;return{possible:trs.length,actual,rate:trs.length?actual/trs.length*100:0}}
function PlayersView({team,onAdd,updateTeam,notify,onPerformance,onEdit}:{team:Team;onAdd:()=>void;updateTeam:(f:(t:Team)=>Team)=>void;notify:(s:string)=>void;onPerformance:(p:Player)=>void;onEdit:(p:Player)=>void}) {
  const [search,setSearch]=useState(''); const [selected,setSelected]=useState<string[]>([]);
  const list=team.players.filter(p=>p.name.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  const toggle=(id:string)=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
  const allVisible=list.length>0&&list.every(p=>selected.includes(p.id));
  const removeSelected=()=>{if(selected.length&&confirm(`${selected.length} Spieler wirklich löschen?`)){updateTeam(t=>({...t,players:t.players.filter(p=>!selected.includes(p.id))}));notify(`${selected.length} Spieler gelöscht`);setSelected([])}};
  return <section className="panel"><div className="panel-head"><div><h3>Kader</h3><p>{team.players.length} Spieler · {team.players.filter(p=>activeOn(p,iso(new Date()))).length} aktuell aktiv</p></div><button className="primary" onClick={onAdd}><Plus/> Spieler hinzufügen</button></div>
    <div className="toolbar"><input placeholder="Spieler suchen …" value={search} onChange={e=>setSearch(e.target.value)}/>{selected.length>0&&<button className="delete bulk-delete" onClick={removeSelected}><Trash2 size={17}/> {selected.length} ausgewählte löschen</button>}</div>
    {team.players.length===0?<Empty text="Noch keine Spieler angelegt. Füge den ersten Spieler hinzu."/>:<div className="table-wrap"><table><thead><tr><th><input type="checkbox" aria-label="Alle auswählen" checked={allVisible} onChange={()=>setSelected(allVisible?selected.filter(id=>!list.some(p=>p.id===id)):[...new Set([...selected,...list.map(p=>p.id)])])}/></th><th>SPIELER</th><th>AKTIV VON</th><th>AKTIV BIS</th><th>STATUS</th><th/></tr></thead><tbody>{list.map(p=><tr key={p.id} className={selected.includes(p.id)?'selected-row':''}><td><input type="checkbox" checked={selected.includes(p.id)} onChange={()=>toggle(p.id)}/></td><td><strong>{p.name}</strong><br/><button className="link" onClick={()=>onPerformance(p)}>Leistungstests</button> · <button className="link" onClick={()=>onEdit(p)}>Bearbeiten</button></td><td>{fmt(p.activeFrom)}</td><td>{p.activeTo?fmt(p.activeTo):'offen'}</td><td><span className={`pill ${activeOn(p,iso(new Date()))?'green':'gray'}`}>{activeOn(p,iso(new Date()))?'Aktiv':'Inaktiv'}</span></td><td><button className="icon-btn danger" onClick={()=>{if(confirm(`${p.name} wirklich löschen?`)){updateTeam(t=>({...t,players:t.players.filter(x=>x.id!==p.id)}));notify('Spieler gelöscht')}}}><Trash2 size={17}/></button></td></tr>)}</tbody></table></div>}</section>
}
function Ranking({team}:{team:Team}){const [sort,setSort]=useState<'rate'|'name'|'actual'>('rate');const rows=team.players.map(p=>({p,...playerStats(team,p)})).sort((a,b)=>sort==='name'?a.p.name.localeCompare(b.p.name):b[sort]-a[sort]);return <section className="panel"><div className="panel-head"><div><h3>Spieler-Rangliste</h3><p>Berücksichtigt nur Einheiten innerhalb des Aktivzeitraums</p></div><select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="rate">Nach Quote</option><option value="actual">Nach Teilnahmen</option><option value="name">Nach Name</option></select></div><div className="table-wrap"><table><thead><tr><th>RANG</th><th>SPIELER</th><th>MÖGLICH</th><th>TEILNAHMEN</th><th>QUOTE</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.p.id}><td><span className={`rank ${i<3?'top':''}`}>{i+1}</span></td><td><strong>{r.p.name}</strong></td><td>{r.possible}</td><td>{r.actual}</td><td><div className="quote-cell"><strong>{r.rate.toFixed(1).replace('.',',')} %</strong><div><i style={{width:`${r.rate}%`}}/></div></div></td></tr>)}</tbody></table></div></section>}

function TrainingModal({team,date,training,close,save,remove,onTeams}:{team:Team;date:string;training:Training|null;close:()=>void;save:(t:Training)=>void;remove?:()=>void;onTeams:(t:Training)=>void}) {
  const active=team.players.filter(p=>activeOn(p,date)).sort((a,b)=>a.name.localeCompare(b.name));
  const [attendance,setAttendance]=useState<Record<string,Status>>(()=>Object.fromEntries(active.map(p=>[p.id,training?.attendance[p.id]??'present'])));
  const [note,setNote]=useState(training?.note??''); const present=active.filter(p=>attendance[p.id]==='present').length;
  return <div className="modal-wrap"><div className="modal wide"><div className="modal-head"><div><span>{training?'TRAINING BEARBEITEN':'NEUES TRAINING'}</span><h2>{fmt(date)}</h2></div><button className="icon-btn" onClick={close}><X/></button></div><div className="attendance-summary"><div><strong>{present}</strong><span>von {active.length} anwesend</span></div><div className="big-rate">{active.length?Math.round(present/active.length*100):0} %</div></div><div className="hint">Alle Spieler sind zunächst anwesend. Ändere nur die Abwesenden.</div><div className="status-list">{active.map(p=><div className="status-row" key={p.id}><strong>{p.name}</strong><div>{([['present','Anwesend'],['excused','Entschuldigt'],['unexcused','Unentsch.'],['injured','Verletzt']] as [Status,string][]).map(([v,l])=><button key={v} className={`${v} ${attendance[p.id]===v?'selected':''}`} onClick={()=>setAttendance(a=>({...a,[p.id]:v}))}>{l}</button>)}</div></div>)}</div><label className="note-label">Notiz (optional)<textarea maxLength={160} value={note} onChange={e=>setNote(e.target.value)} placeholder="z. B. Schwerpunkt, Besonderheiten …"/></label><div className="modal-actions"><button className="secondary" onClick={()=>onTeams({id:training?.id??uid(),date,note,attendance,teamAssignments:training?.teamAssignments,gameForms:training?.gameForms})}><Shuffle size={18}/> Teams zusammenstellen</button>{remove&&<button className="delete" onClick={remove}><Trash2/> Löschen</button>}<span/><button className="secondary" onClick={close}>Abbrechen</button><button className="primary" onClick={()=>save({id:training?.id??uid(),date,note,attendance,gameForms:training?.gameForms,teamAssignments:training?.teamAssignments})}>Training speichern</button></div></div></div>
}
function TeamBuilder({team,training,close,save}:{team:Team;training:Training;close:()=>void;save:(tr:Training)=>void}) {
 const present=team.players.filter(p=>activeOn(p,training.date)&&(training.attendance[p.id]??'present')==='present').sort((a,b)=>a.name.localeCompare(b.name));
 const legacy=training.teamAssignments??{};
 const initial: [GameForm,GameForm]=training.gameForms
 ? training.gameForms.map(f=>({...f,assignments:{...f.assignments}})) as [GameForm,GameForm]
 : [
   {name:'Spielform 1',teamCount:2,assignments:legacy},
   {name:'Spielform 2',teamCount:2,assignments:{}}
 ];
 const [forms,setForms]=useState<[GameForm,GameForm]>(initial); const [active,setActive]=useState<0|1>(0);
 const form=forms[active];
 const patch=(p:Partial<GameForm>)=>setForms(fs=>fs.map((f,i)=>i===active?{...f,...p}:f) as [GameForm,GameForm]);
 const assign=(id:string,n:1|2|3)=>patch({assignments:{...form.assignments,[id]:n}});
 const randomize=()=>{const ids=[...present].sort(()=>Math.random()-.5);const a:Record<string,1|2|3>={};ids.forEach((p,i)=>a[p.id]=((i%form.teamCount)+1) as 1|2|3);patch({assignments:a})};
 const setCount=(n:2|3)=>{const a={...form.assignments};Object.keys(a).forEach(id=>{if(a[id]>n)a[id]=((present.findIndex(p=>p.id===id)%n)+1) as 1|2});patch({teamCount:n,assignments:a})};
 const finish=()=>save({...training,gameForms:forms.map(f=>({...f,assignments:{...f.assignments}})) as [GameForm,GameForm],teamAssignments:{...forms[0].assignments}});
 const switchForm=(n:0|1)=>{ setForms(fs=>fs.map(f=>({...f,assignments:{...f.assignments}})) as [GameForm,GameForm]); setActive(n); };
 return <div className="modal-wrap"><div className="modal wide team-builder"><div className="modal-head"><div><span>TEAMZUSAMMENSTELLUNG</span><h2>2 Spielformen</h2><p>{fmt(training.date)} · {present.length} anwesende Spieler</p></div><button className="icon-btn" onClick={close}><X/></button></div>
  <div className="game-tabs"><button className={active===0?'active':''} onClick={()=>switchForm(0)}>{forms[0].name}</button><button className={active===1?'active':''} onClick={()=>switchForm(1)}>{forms[1].name}</button></div>
  <div className="game-form-tools"><input value={form.name} maxLength={40} onChange={e=>patch({name:e.target.value})} placeholder="Name der Spielform"/><div><button className={form.teamCount===2?'active':''} onClick={()=>setCount(2)}>2 Teams</button><button className={form.teamCount===3?'active':''} onClick={()=>setCount(3)}>3 Teams</button><button onClick={randomize}><Shuffle size={16}/> Mischen</button></div></div>
  <div className="swipe-hint">Spieler zuordnen · nach links wischen für die Teamübersicht →</div>
  <div className="team-builder-pages">
   <section className="builder-page"><div className="status-list">{present.map(p=><div className="status-row" key={p.id}><strong>{p.name}</strong><div>{Array.from({length:form.teamCount},(_,i)=>(i+1) as 1|2|3).map(n=><button key={n} className={form.assignments[p.id]===n?'present selected':''} onClick={()=>assign(p.id,n)}>T{n}</button>)}</div></div>)}</div></section>
   <section className="builder-page team-overview"><h3>{form.name} – Übersicht</h3>{Array.from({length:form.teamCount},(_,i)=>(i+1) as 1|2|3).map(n=><div className="overview-team" key={n}><strong>Team {n}</strong>{present.filter(p=>form.assignments[p.id]===n).map(p=><span key={p.id}>{p.name}</span>)}{!present.some(p=>form.assignments[p.id]===n)&&<em>Noch keine Spieler</em>}</div>)}</section>
  </div>
  <div className="modal-actions sticky-actions"><button className="secondary" onClick={close}>Zurück</button><span/><button className="primary" onClick={finish}>Teamaufteilung übernehmen</button></div>
 </div></div>
}
function performanceValue(t:PerformanceTest,v:number){if(t.unit==='time'){const m=Math.floor(v/60),s=Math.round(v%60);return `${m}:${String(s).padStart(2,'0')}`}return `${v} ${t.unit==='meters'?'m':t.unit==='seconds'?'s':''}`.trim()}
function PerformancePlayerModal({team,player,close,updateTeam,notify}:{team:Team;player:Player;close:()=>void;updateTeam:(f:(t:Team)=>Team)=>void;notify:(s:string)=>void}){
 const tests=team.performanceTests??[]; const [testId,setTestId]=useState(tests[0]?.id??''); const [date,setDate]=useState(iso(new Date())); const [raw,setRaw]=useState(''); const [note,setNote]=useState(''); const test=tests.find(t=>t.id===testId); const results=(player.performance?.[testId]??[]).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const parse=()=>{if(!test)return NaN;if(test.unit==='time'&&raw.includes(':')){const [m,s]=raw.split(':').map(Number);return m*60+s}return Number(raw.replace(',','.'))};
 const saveResult=()=>{const value=parse();if(!test||!Number.isFinite(value))return;updateTeam(t=>({...t,players:t.players.map(p=>p.id===player.id?{...p,performance:{...(p.performance??{}),[testId]:[...(p.performance?.[testId]??[]),{id:uid(),date,value,note}].slice(-5)}}:p)}));setRaw('');setNote('');notify('Testergebnis gespeichert')};
 return <div className="modal-wrap"><div className="modal wide"><div className="modal-head"><div><span>LEISTUNGSTESTS</span><h2>{player.name}</h2></div><button className="icon-btn" onClick={close}><X/></button></div>{!tests.length?<div className="hint">Lege zuerst unter „Leistung“ einen Leistungstest an.</div>:<><div className="form"><label>Test<select value={testId} onChange={e=>setTestId(e.target.value)}>{tests.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><div className="form-row"><label>Datum<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Wert<input value={raw} onChange={e=>setRaw(e.target.value)} placeholder={test?.unit==='time'?'z. B. 18:57':'Wert'}/></label></div><label>Notiz (optional)<input value={note} onChange={e=>setNote(e.target.value)} placeholder="z. B. nach Verletzung"/></label><button className="primary" disabled={!raw||results.length>=5} onClick={saveResult}>Ergebnis speichern ({results.length}/5)</button></div>{test&&<div className="training-list">{results.map((r,i)=><div className="training-row" key={r.id}><div className="date-badge"><strong>{i+1}</strong><span>Test</span></div><div className="row-main"><strong>{performanceValue(test,r.value)}</strong><span>{fmt(r.date)}{r.note?' · '+r.note:''}</span></div></div>)}</div>}</>}</div></div>
}
function PerformanceView({team,updateTeam,notify}:{team:Team;updateTeam:(f:(t:Team)=>Team)=>void;notify:(s:string)=>void}){
 const tests=team.performanceTests??[]; const [name,setName]=useState(''); const [unit,setUnit]=useState<PerformanceTest['unit']>('time'); const [lower,setLower]=useState(true); const [selected,setSelected]=useState(tests[0]?.id??''); const test=tests.find(t=>t.id===selected)??tests[0];
 const addTest=()=>{if(!name.trim()||tests.length>=5)return;const nt={id:uid(),name:name.trim(),unit,lowerIsBetter:lower};updateTeam(t=>({...t,performanceTests:[...(t.performanceTests??[]),nt]}));setName('');setSelected(nt.id);notify('Leistungstest angelegt')};
 const series=test?Array.from({length:5},(_,i)=>{const vals=team.players.map(p=>(p.performance?.[test.id]??[]).slice().sort((a,b)=>a.date.localeCompare(b.date))[i]?.value).filter((v):v is number=>typeof v==='number');return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null}):[];
 return <><section className="panel"><div className="panel-head"><div><h3>Leistungstests</h3><p>Bis zu 5 eigene Tests · je Spieler maximal 5 Messungen</p></div></div><div className="form-row"><input value={name} onChange={e=>setName(e.target.value)} placeholder="z. B. 5.000-m-Lauf"/><select value={unit} onChange={e=>setUnit(e.target.value as PerformanceTest['unit'])}><option value="time">min:sek</option><option value="meters">Meter</option><option value="seconds">Sekunden</option><option value="number">Zahl / Level</option></select><select value={lower?'lower':'higher'} onChange={e=>setLower(e.target.value==='lower')}><option value="lower">Niedriger ist besser</option><option value="higher">Höher ist besser</option></select><button className="primary" disabled={!name.trim()||tests.length>=5} onClick={addTest}><Plus size={18}/> Test anlegen</button></div>{tests.length>0&&<div className="toolbar"><select value={test?.id??''} onChange={e=>setSelected(e.target.value)}>{tests.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>}</section>{test&&<section className="panel"><div className="panel-head"><div><h3>Teamentwicklung · {test.name}</h3><p>Durchschnitt der vorhandenen Spielerwerte je Messung</p></div></div><div style={{display:'flex',alignItems:'end',gap:12,height:220,padding:'20px 10px'}}>{series.map((v,i)=>{const vals=series.filter((x):x is number=>x!==null);const max=Math.max(...vals,1),h=v===null?0:Math.max(12,v/max*170);return <div key={i} style={{flex:1,textAlign:'center'}}><div title={v===null?'Kein Wert':performanceValue(test,v)} style={{height:h,background:'currentColor',opacity:.65,borderRadius:'8px 8px 0 0'}}/><strong>{v===null?'–':performanceValue(test,v)}</strong><small style={{display:'block'}}>Test {i+1}</small></div>})}</div></section>}</>
}
function PlayerModal({team,player,close,save}:{team:Team;player?:Player|null;close:()=>void;save:(p:Player)=>void}){const[name,setName]=useState(player?.name??''),[from,setFrom]=useState(player?.activeFrom??team.start),[to,setTo]=useState(player?.activeTo??team.end);return <div className="modal-wrap"><div className="modal small"><div className="modal-head"><h2>{player?'Spieler bearbeiten':'Spieler hinzufügen'}</h2><button className="icon-btn" onClick={close}><X/></button></div><div className="form"><label>Name<input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Vor- und Nachname"/></label><div className="form-row"><label>Aktiv von<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Aktiv bis<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div></div><div className="modal-actions"><span/><button className="secondary" onClick={close}>Abbrechen</button><button className="primary" disabled={!name.trim()} onClick={()=>save({...(player??{id:uid()}),name:name.trim(),activeFrom:from,activeTo:to})}>{player?'Änderungen speichern':'Hinzufügen'}</button></div></div></div>}
function download(team:Team,type:'players'|'trainings'){const esc=(s:string|number)=>`\"${String(s).replaceAll('\"','\"\"')}\"`;let rows:string[][]=[];if(type==='players'){rows=[['Spieler','Aktiv von','Aktiv bis','Mögliche Trainings','Teilnahmen','Quote %'],...team.players.map(p=>{const s=playerStats(team,p);return[p.name,p.activeFrom,p.activeTo,String(s.possible),String(s.actual),s.rate.toFixed(1).replace('.',',')]})]}else{rows=[['Datum','Notiz','Aktive Spieler','Teilnehmer','Quote %','Entschuldigt','Unentschuldigt','Verletzt'],...team.trainings.sort((a,b)=>a.date.localeCompare(b.date)).map(t=>{const ps=team.players.filter(p=>activeOn(p,t.date)),count=(st:Status)=>ps.filter(p=>(t.attendance[p.id]??'present')===st).length,pr=count('present');return[t.date,t.note,String(ps.length),String(pr),(ps.length?pr/ps.length*100:0).toFixed(1).replace('.',','),String(count('excused')),String(count('unexcused')),String(count('injured'))]})]};const csv='\\uFEFF'+rows.map(r=>r.map(esc).join(';')).join('\\r\\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=`${team.name.replaceAll(' ','-')}-${type}.csv`;a.click();URL.revokeObjectURL(a.href)}

// Read-only, full-fidelity backup of the selected team only.
// No browser storage changes; no request to a server.
function downloadTeamBackup(team:Team){
  const payload = {
    format: 'trainingsbeteiligung-team',
    version: 1,
    exportedAt: new Date().toISOString(),
    team,
  };
  const blob = new Blob([JSON.stringify(payload,null,2)], {type:'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `trainingsbeteiligung-${team.name.replace(/[^\p{L}\p{N}_-]+/gu,'-')}-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);
  try { a.click(); } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function ArchiveView({data,team,setData,notify}:{data:Data;team:Team;setData:React.Dispatch<React.SetStateAction<Data>>;notify:(s:string)=>void}){const archived=data.teams.filter(t=>t.archived);return <><section className="panel export-panel"><div><Download/><div><h3>Daten exportieren</h3><p>CSV-Auswertungen herunterladen oder die ausgewählte Mannschaft vollständig als JSON sichern (einschließlich Anwesenheiten pro Spieler, Leistungstests und Teamaufteilungen). Die JSON-Datei enthält personenbezogene Daten – bitte geschützt aufbewahren.</p></div></div><div><button className="secondary" onClick={()=>{download(team,'players');notify('Spielerdaten exportiert')}}>Spielerdaten CSV</button><button className="primary" onClick={()=>{download(team,'trainings');notify('Trainingsdaten exportiert')}}>Trainingsdaten CSV</button><button className="secondary" onClick={()=>{downloadTeamBackup(team);notify('Mannschaft vollständig gesichert')}}>Mannschaft sichern (JSON)</button></div></section><section className="panel"><div className="panel-head"><div><h3>Saisonarchiv</h3><p>Abgeschlossene Mannschaften und Saisons</p></div><button className="secondary" onClick={()=>{if(confirm('Aktuelle Mannschaft archivieren?')){setData(d=>({...d,teams:d.teams.map(t=>t.id===team.id?{...t,archived:true}:t),selectedTeamId:d.teams.find(t=>t.id!==team.id&&!t.archived)?.id??team.id}));notify('Saison archiviert')}}}>Aktuelle Saison archivieren</button></div>{archived.length?archived.map(t=><div className="archive-row" key={t.id}><Archive/><div><strong>{t.name} · {t.season}</strong><span>{t.trainings.length} Trainings · {stats(t).rate.toFixed(1).replace('.',',')} % Beteiligung</span></div></div>):<Empty text="Noch keine Saison archiviert."/>}</section></>}
function SettingsModal({team,data,close,updateTeam,setData,notify}:{team:Team;data:Data;close:()=>void;updateTeam:(f:(t:Team)=>Team)=>void;setData:React.Dispatch<React.SetStateAction<Data>>;notify:(s:string)=>void}){const[name,setName]=useState(team.name),[season,setSeason]=useState(team.season),[start,setStart]=useState(team.start),[end,setEnd]=useState(team.end),[newTeam,setNewTeam]=useState('');return <div className="modal-wrap"><div className="modal small"><div className="modal-head"><h2>Einstellungen</h2><button className="icon-btn" onClick={close}><X/></button></div><div className="form"><label>Mannschaftsname<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Saisonbezeichnung<input value={season} onChange={e=>setSeason(e.target.value)}/></label><div className="form-row"><label>Saisonstart<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Saisonende<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label></div><hr/><label>Neue Mannschaft<div className="inline-add"><input value={newTeam} onChange={e=>setNewTeam(e.target.value)} placeholder="z. B. U15"/><button className="secondary" disabled={!newTeam.trim()} onClick={()=>{const t:Team={id:uid(),name:newTeam.trim(),season:team.season,start:team.start,end:team.end,archived:false,players:[],trainings:[]};setData(d=>({...d,teams:[...d.teams,t],selectedTeamId:t.id}));close();notify('Mannschaft angelegt')}}>Anlegen</button></div></label></div><div className="modal-actions"><span/><button className="secondary" onClick={close}>Abbrechen</button><button className="primary" onClick={()=>{updateTeam(t=>({...t,name,season,start,end}));close();notify('Einstellungen gespeichert')}}>Speichern</button></div></div></div>}
function Empty({text}:{text:string}){return <div className="empty"><CalendarDays/><p>{text}</p></div>}
export default App;