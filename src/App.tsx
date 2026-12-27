import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Search, Gamepad2, Library, LayoutGrid, Settings, RefreshCw, Play, ExternalLink,
  CheckCircle2, Circle, AlertTriangle, Monitor, ShieldCheck, Gamepad, Download,
  Sparkles, Cpu, Joystick, ChevronRight, Wifi, Keyboard, HardDrive
} from 'lucide-react';
import { launchers } from './catalog';

type NativeLauncher = { id:string; installed:boolean; method:string; detail:string };
type Game = { id:string; name:string; desktop_id:string; exec:string; icon:string; source:string };
type Page = 'home'|'library'|'controllers'|'settings';

const descriptions:Record<string,string> = {
  steam:'Steam',epic:'Epic Games',ubisoft:'Ubisoft Connect',ea:'EA app','battle-net':'Battle.net',gog:'GOG GALAXY',
  rockstar:'Rockstar Games',amazon:'Amazon Games',itch:'itch.io',riot:'Riot Client',xbox:'Xbox app',
  playnite:'Playnite',heroic:'Heroic Games Launcher',lutris:'Lutris'
};
const isDesktop = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export default function App(){
  const [page,setPage]=useState<Page>('home');
  const [query,setQuery]=useState('');
  const [native,setNative]=useState<NativeLauncher[]>([]);
  const [games,setGames]=useState<Game[]>([]);
  const [loading,setLoading]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [gamepads,setGamepads]=useState<Gamepad[]>([]);
  const [platform,setPlatform]=useState(isDesktop()?'Desktop app':'Anteprima browser');
  const [selectedLaunchers,setSelectedLaunchers]=useState<string[]|null>(()=>{try{const v=localStorage.getItem('oneplay.selectedLaunchers');return v?JSON.parse(v):null;}catch{return null;}});
  const [accountStarted,setAccountStarted]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('oneplay.accountStarted')||'[]');}catch{return [];}});
  const [showSetup,setShowSetup]=useState(false);
  useEffect(()=>{if(selectedLaunchers===null)setShowSetup(true);},[selectedLaunchers]);
  const saveSelection=(ids:string[])=>{setSelectedLaunchers(ids);localStorage.setItem('oneplay.selectedLaunchers',JSON.stringify(ids));setShowSetup(false);};
  const connectLauncher=async(id:string)=>{const ok=await launch(id);if(ok&&['steam','heroic','lutris','itch','ubisoft','gog'].includes(id)){const next=Array.from(new Set([...accountStarted,id]));setAccountStarted(next);localStorage.setItem('oneplay.accountStarted',JSON.stringify(next));}};

  const scan=useCallback(async()=>{
    setLoading(true); setError(''); setMessage('');
    if(!isDesktop()){setNative([]);setGames([]);setMessage('Apri la versione desktop installata per eseguire la scansione del sistema.');setLoading(false);return;}
    try{
      const [l,g,p]=await Promise.all([
        invoke<NativeLauncher[]>('discover_launchers'),
        invoke<Game[]>('list_games'),
        invoke<string>('get_platform')
      ]);
      setNative(l);setGames(g);setPlatform(p);
      setMessage(`Scansione completata: ${l.filter(x=>x.installed).length} launcher rilevati e ${g.length} giochi trovati.`);
    }catch(e){setError(String(e));}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{scan();},[scan]);
  useEffect(()=>{
    const update=()=>setGamepads(Array.from(navigator.getGamepads?.()||[]).filter((g):g is Gamepad=>!!g));
    window.addEventListener('gamepadconnected',update);window.addEventListener('gamepaddisconnected',update);
    const timer=window.setInterval(update,1500);update();
    return()=>{window.clearInterval(timer);window.removeEventListener('gamepadconnected',update);window.removeEventListener('gamepaddisconnected',update);};
  },[]);
  const launcherItems=useMemo(()=>launchers.filter(x=>(x.name+' '+x.description+' '+x.category).toLowerCase().includes(query.toLowerCase())),[query]);
  const installedCount=native.filter(x=>x.installed).length;
  const launch=async(id:string):Promise<boolean>=>{
    setError('');setMessage('');
    if(!isDesktop()){setError('L’avvio è disponibile nella versione desktop ONEPLAY.');return false;}
    try{const result=await invoke<string>('launch_launcher',{id});setMessage(result);return true;}
    catch(e){setError(String(e));return false;}
  };
  const launchGame=async(id:string)=>{
    setError('');setMessage('');
    try{const result=await invoke<string>('launch_game',{desktopId:id});setMessage(result);}
    catch(e){setError(String(e));}
  };
  const nav=[{id:'home' as Page,label:'Panoramica',icon:LayoutGrid},{id:'library' as Page,label:'Libreria giochi',icon:Library},{id:'controllers' as Page,label:'Controller',icon:Gamepad2},{id:'settings' as Page,label:'Impostazioni',icon:Settings}];
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="logo">O</div><div><b>ONEPLAY</b><small>EVERY GAME. ONE PLACE.</small></div></div>
      <nav>{nav.map(n=><button key={n.id} className={page===n.id?'active':''} onClick={()=>setPage(n.id)}><n.icon size={18}/>{n.label}</button>)}</nav>
      <div className="side-bottom"><span className="status-dot"/><span>ONEPLAY · Alpha 0.5</span></div>
    </aside>
    <main>
      {showSetup&&<SetupWizard onSave={saveSelection} onSkip={()=>saveSelection([])}/>}
      <header><div><div className="eyebrow">UNIVERSAL GAMING HUB</div><h1>{nav.find(n=>n.id===page)?.label}</h1><p>La tua libreria PC, i tuoi launcher e i tuoi controller.</p></div><div className="header-actions"><span className="platform"><Monitor size={14}/>{platform}</span><button className="scan" onClick={scan} disabled={loading}><RefreshCw size={15} className={loading?'spin':''}/>{loading?'Scansione…':'Scansiona PC'}</button></div></header>
      {(message||error)&&<div className={error?'alert error':'alert'}><span>{error?<AlertTriangle size={17}/>:<CheckCircle2 size={17}/>}</span>{error||message}<button onClick={()=>{setMessage('');setError('');}}>×</button></div>}
      {page==='home'&&<>
        <section className="hero"><div className="hero-copy"><div className="pill"><span/> DESKTOP GAMING HUB</div><h2>Tutti i tuoi giochi.<br/><em>Un’unica casa.</em></h2><p>Raccogli i launcher rilevati, consulta i giochi installati e avviali da un’unica interfaccia. Le integrazioni vengono indicate in base a ciò che il sistema riesce davvero a rilevare.</p><div className="hero-meta"><span><Monitor size={15}/> Windows · Linux · macOS*</span><span><Gamepad2 size={15}/> Controller-ready</span></div></div><div className="hero-art"><div className="orbit o1"/><div className="orbit o2"/><div className="controller"><Gamepad2 size={104} strokeWidth={1.1}/></div><div className="float-chip chip-a">STEAM</div><div className="float-chip chip-b">HEROIC</div><div className="float-chip chip-c">LUTRIS</div></div></section>
        <section className="stats"><div><span>Launcher nel catalogo</span><b>{launchers.length}</b><small>Store e client principali</small></div><div><span>Launcher rilevati</span><b>{installedCount}</b><small>Su questo sistema</small></div><div><span>Giochi trovati</span><b>{games.length}</b><small>Voci desktop indicizzate</small></div><div><span>Controller connessi</span><b>{gamepads.length}</b><small>Gamepad API</small></div></section>
        <section className="section-head"><div><h3>I tuoi launcher</h3><p>Apri i client disponibili oppure controlla cosa manca.</p></div><button className="text-button" onClick={()=>setPage('settings')}>Dettagli integrazioni <ChevronRight size={15}/></button></section>
        <div className="launcher-grid">{launcherItems.slice(0,8).map(x=><LauncherCard key={x.id} item={x} native={native.find(n=>n.id===x.id)} onLaunch={launch}/>)}</div>
        <div className="bottom-grid"><section className="panel"><div className="panel-head"><div><h3>Giochi rilevati</h3><p>Applicazioni classificate come giochi dal desktop Linux.</p></div><button onClick={()=>setPage('library')}>Apri libreria <ChevronRight size={14}/></button></div>{games.slice(0,4).map(g=><GameRow key={g.id} game={g} onLaunch={launchGame}/>) }{games.length===0&&<div className="empty">Nessun gioco trovato dalla scansione. Alcuni store mantengono le librerie in database privati non ancora importati.</div>}</section>
        <section className="panel controller-panel"><div className="panel-head"><div><h3>Controller</h3><p>Dispositivi visibili al sistema.</p></div><Gamepad2/></div><div className="controller-number">{gamepads.length}</div><b>{gamepads.length===1?'controller connesso':'controller connessi'}</b><p>Apri la sezione Controller per vedere i dispositivi rilevati.</p><button onClick={()=>setPage('controllers')}>Gestisci controller <ChevronRight size={14}/></button></section></div>
      </>}
      {page==='library'&&<><section className="library-toolbar"><div><h2>Libreria locale</h2><p>{games.length} giochi rilevati tramite voci applicazione desktop.</p></div><div className="search"><Search size={17}/><input placeholder="Cerca un gioco..." value={query} onChange={e=>setQuery(e.target.value)}/></div></section><div className="game-grid">{games.filter(g=>g.name.toLowerCase().includes(query.toLowerCase())).map(g=><GameTile key={g.id} game={g} onLaunch={launchGame}/>)}</div>{games.length===0&&<div className="empty large"><Library size={32}/><b>La libreria è ancora vuota</b><p>La scansione attuale importa le applicazioni gioco esposte dal menu desktop Linux. L'importazione completa da account Steam, Epic, EA e altri store richiede adapter specifici e autorizzazioni.</p><button className="scan" onClick={scan}><RefreshCw size={15}/> Riprova scansione</button></div>}</>}
      {page==='controllers'&&<><section className="section-head"><div><h3>Dispositivi di input</h3><p>Rilevamento tramite Gamepad API del sistema e della WebView.</p></div></section><div className="controller-list">{gamepads.map((g,i)=><div className="device" key={g.index}><div className="device-icon"><Gamepad2/></div><div className="device-info"><b>{g.id||`Controller ${i+1}`}</b><span>Indice {g.index} · {g.mapping||'mapping standard'} · {g.buttons.length} pulsanti · {g.axes.length} assi</span></div><span className="connected"><span/>Connesso</span></div>)}{gamepads.length===0&&<div className="empty large"><Joystick size={34}/><b>Nessun controller rilevato</b><p>Collega un controller via USB o Bluetooth e premi un pulsante. La compatibilità effettiva, inclusa quella del Nintendo Switch 2 Pro Controller, deve essere verificata sul dispositivo e sul sistema operativo.</p></div>}</div><section className="notice"><ShieldCheck/><div><b>Supporto controller</b><p>Questa versione rileva i gamepad esposti dalla WebView. Rimappatura, profili persistenti, vibrazione e configurazione avanzata non sono ancora implementati.</p></div></section></>}
      {page==='settings'&&<><section className="section-head"><div><h3>I miei account</h3><p>Scegli i client da usare e avvia il login nei rispettivi programmi ufficiali.</p></div><button className="text-button" onClick={()=>setShowSetup(true)}>Modifica selezione</button></section><div className="integration-list">{launchers.filter(x=>selectedLaunchers===null||selectedLaunchers.includes(x.id)).map(x=>{const n=native.find(v=>v.id===x.id);const started=accountStarted.includes(x.id);return <div className="integration" key={x.id}><div className="mini-logo">{x.name.slice(0,1)}</div><div className="integration-info"><b>{x.name}</b><span>{started?'Client avviato: completa o verifica il login nel launcher.':(n?.detail||'Client non rilevato su questo PC')}</span></div><span className={started?'tag good':'tag'}>{started?'Login da verificare':n?.installed?'Pronto':'Non rilevato'}</span><button className="connect-button" onClick={()=>connectLauncher(x.id)}>Collega</button></div>})}{selectedLaunchers?.length===0&&<div className="empty">Non hai ancora selezionato launcher. Usa “Modifica selezione” per iniziare.</div>}</div><section className="notice"><ShieldCheck/><div><b>Come funziona il collegamento</b><p>ONEPLAY avvia il client selezionato: effettua l'accesso nella finestra ufficiale del launcher. In questa versione ONEPLAY non riceve password, token né conferme OAuth, quindi non può certificare autonomamente che l'account sia autenticato.</p></div></section><section className="notice"><AlertTriangle/><div><b>Limiti noti della versione Alpha 0.5</b><p>Su Linux questa build rileva comandi e alcune voci .desktop, importa le applicazioni gioco visibili nel menu e avvia Steam, Heroic, Lutris e itch.io quando disponibili; Ubisoft e GOG vengono aperti tramite URI. Epic, EA, Battle.net, Rockstar, Amazon, Riot, Xbox e Playnite non hanno ancora adapter Linux completi. Nessun account o password viene letto. Il catalogo non equivale a sincronizzazione universale delle librerie.</p></div></section></>}
      <footer><span>ONEPLAY Universal Launcher · Alpha 0.5</span><span><ShieldCheck size={13}/> Rilevamento locale · nessuna password raccolta</span></footer>
    </main>
  </div>;
}

function LauncherCard({item,native,onLaunch}:{item:(typeof launchers)[number];native?:NativeLauncher;onLaunch:(id:string)=>void}){
 const ready=!!native?.installed;
 return <article className="launcher"><div className="launcher-top"><div className={'launcher-icon icon-'+item.id}>{item.name.slice(0,1)}</div><span className={ready?'state native':'state planned'}>{ready?'Rilevato':'Non rilevato'}</span></div><h4>{item.name}</h4><p>{item.description}</p><div className="platform">{item.platforms}</div><div className="card-bottom"><span>{item.category}</span><button disabled={!ready} onClick={()=>onLaunch(item.id)} title={ready?'Avvia launcher':'Launcher non rilevato'}>{ready?<Play size={15}/>:<Circle size={14}/>}</button></div></article>;
}
function GameRow({game,onLaunch}:{game:Game;onLaunch:(id:string)=>void}){return <div className="game-row"><div className="game-icon"><Gamepad2 size={18}/></div><div><b>{game.name}</b><span>{game.source}</span></div><button onClick={()=>onLaunch(game.desktop_id)}><Play size={14}/> Avvia</button></div>}
function GameTile({game,onLaunch}:{game:Game;onLaunch:(id:string)=>void}){return <article className="game-tile"><div className="tile-art"><Gamepad2 size={36}/></div><b>{game.name}</b><span>{game.source}</span><button onClick={()=>onLaunch(game.desktop_id)}><Play size={14}/> Avvia gioco</button></article>}

function SetupWizard({onSave,onSkip}:{onSave:(ids:string[])=>void;onSkip:()=>void}){
 const [chosen,setChosen]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('oneplay.selectedLaunchers')||'[]');}catch{return [];}});
 const toggle=(id:string)=>setChosen(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 return <div className="setup-backdrop"><section className="setup-modal"><div className="eyebrow">BENVENUTO IN ONEPLAY</div><h2>Quali launcher usi?</h2><p>Seleziona i client che vuoi trovare nella tua area account. Potrai cambiare scelta in qualsiasi momento.</p><div className="setup-grid">{launchers.map(x=><label className={chosen.includes(x.id)?'setup-choice chosen':'setup-choice'} key={x.id}><input type="checkbox" checked={chosen.includes(x.id)} onChange={()=>toggle(x.id)}/><span className="setup-check">{chosen.includes(x.id)?'✓':'+'}</span><span><b>{x.name}</b><small>{x.category}</small></span></label>)}</div><div className="setup-actions"><button className="setup-skip" onClick={onSkip}>Salta per ora</button><button className="scan" onClick={()=>onSave(chosen)} disabled={chosen.length===0}>Continua con {chosen.length} selezionati</button></div><small className="setup-footnote">Il login avviene nei client ufficiali. ONEPLAY non chiede né memorizza le tue password.</small></section></div>
}
