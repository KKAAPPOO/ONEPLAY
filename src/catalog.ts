export type Launcher = { id:string; name:string; category:string; description:string; platforms:string; method:string; url?:string; status:'planned'|'protocol'|'native'; };
export const launchers: Launcher[] = [
{id:'steam',name:'Steam',category:'Store & library',description:'Libreria, giochi installati e avvio tramite protocollo Steam.',platforms:'Windows · Linux · macOS',method:'steam://',url:'steam://open/main',status:'protocol'},
{id:'epic',name:'Epic Games Launcher',category:'Store & library',description:'Avvio del client Epic e futura importazione libreria.',platforms:'Windows · macOS',method:'Percorso installazione / URI',status:'planned'},
{id:'ubisoft',name:'Ubisoft Connect',category:'Publisher launcher',description:'Supporto dedicato per giochi Ubisoft e avvio del client.',platforms:'Windows · macOS (disponibilità variabile)',method:'Uplay protocol / percorso client',url:'uplay://',status:'protocol'},
{id:'ea',name:'EA app',category:'Publisher launcher',description:'Avvio EA app e giochi EA installati.',platforms:'Windows · macOS',method:'Percorso installazione / URI',status:'planned'},
{id:'battle-net',name:'Battle.net',category:'Publisher launcher',description:'Client Blizzard: Battle.net, World of Warcraft, Diablo e Overwatch.',platforms:'Windows · macOS',method:'Percorso installazione / URI',status:'planned'},
{id:'gog',name:'GOG GALAXY',category:'Store & library',description:'Giochi DRM-free e libreria GOG.',platforms:'Windows · macOS',method:'goggalaxy:// / percorso client',url:'goggalaxy://',status:'protocol'},
{id:'rockstar',name:'Rockstar Games Launcher',category:'Publisher launcher',description:'Avvio Rockstar Games Launcher e titoli Rockstar.',platforms:'Windows · macOS',method:'Percorso installazione / URI',status:'planned'},
{id:'amazon',name:'Amazon Games',category:'Store & library',description:'Rilevamento e avvio dell’app Amazon Games.',platforms:'Windows',method:'Percorso installazione',status:'planned'},
{id:'itch',name:'itch.io',category:'Indie store',description:'Client itch e giochi indie installati.',platforms:'Windows · Linux · macOS',method:'itch protocol / percorso client',status:'planned'},
{id:'riot',name:'Riot Client',category:'Publisher launcher',description:'Riot Client per VALORANT, League of Legends e altri titoli.',platforms:'Windows · macOS (catalogo variabile)',method:'Percorso installazione',status:'planned'},
{id:'xbox',name:'Xbox app / PC Game Pass',category:'Store & subscription',description:'Giochi PC Game Pass e Microsoft Store.',platforms:'Windows',method:'URI xbox / Gaming Services',url:'xbox://',status:'protocol'},
{id:'playnite',name:'Playnite',category:'Library manager',description:'Possibile integrazione come libreria aggregata.',platforms:'Windows',method:'Avvio eseguibile',status:'planned'},
{id:'heroic',name:'Heroic Games Launcher',category:'Open source launcher',description:'Epic, GOG e Amazon su Windows, Linux e macOS.',platforms:'Windows · Linux · macOS',method:'heroic:// / percorso client',status:'planned'},
{id:'lutris',name:'Lutris',category:'Linux gaming',description:'Gestione giochi e runner su Linux.',platforms:'Linux',method:'CLI lutris',status:'planned'}
];