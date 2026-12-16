import { StrictMode, useEffect, useRef, useState } from 'react';
import { loadPlayerApi, savePlayerApi } from './lib/api';
import { joinZonePresence, updateZonePresence, type ZonePresence } from './lib/realtime';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './premium-theme.css';
import { BabylonWorldCanvas } from './BabylonWorldCanvas';
import { MotionPreviewPanel } from './MotionPreviewPanel';
import { canEnterZone, canWalkTile,  findTilePath, getNearestPoi, interactWithPoi, interactWithNpc, getReachableZones, getZone, getZoneStatus, generateScenario, generateWorldEvent, getZoneDynamicModifiers, getZoneEnvironment, getZoneNpcs, getZoneFactionPressure, getFactionPressureLabel, getWorldEventProgress, getWorldEventPhase, getWorldEventPoint, getTile, moveTile, zones } from './world';
import { createEncounter, getCombatReward, getCombatSummary, playerAttack, playerGuard, playerHeavyStrike, type CombatState } from './combat';
import { equipCard, factions, fuseCards, getCardFusionCost, getEquippedCard, grantArenaReward, applyPoiReward, applyScenarioChoice, applyCombatOutcome, applyWorldEventState, applyNpcInteraction, explore, loadPlayer, savePlayer, upgradeCard, craftArtifact, buildWorkshop, getMarketQuote, BUILDING_CATALOG, RESOURCE_CATALOG, PROFESSION_CATALOG, type Faction } from './game';

function isFreshRemotePresence(entry: ZonePresence) { return Date.now() - entry.updatedAt <= 15000; }

function App() {
  const [player, setPlayer] = useState(loadPlayer);
  const [name, setName] = useState(player.name === 'Arena Player' ? '' : player.name);
  const [creating, setCreating] = useState(player.name === 'Arena Player');
  const [combat, setCombat] = useState<CombatState | null>(null);
  const [lastCardXp, setLastCardXp] = useState(0);
  const [fusionSourceId, setFusionSourceId] = useState<string | null>(null);
  const [worldTile, setWorldTile] = useState(player.worldTile);
  const [worldMessage, setWorldMessage] = useState('Select a tile to move.');
  const [waypoint, setWaypoint] = useState<{x:number;y:number}|null>(null);
  const [pathLength, setPathLength] = useState(0);
  const [selectedSignal, setSelectedSignal] = useState<{type:'poi'|'npc'|'event'; name:string; x:number; y:number} | null>(null);
  const [worldEvent, setWorldEvent] = useState(generateWorldEvent(getZone(player.zoneId),player.worldThreat,player.worldResources,player.explorationCount,player.factionStates.find(f=>f.faction===getZone(player.zoneId).faction)?.influence??100));
  const [worldEventAge, setWorldEventAge] = useState(0);
  const [scenario, setScenario] = useState(generateScenario(getZone(player.zoneId), player.level, player.explorationCount));
  const [poiMessage, setPoiMessage] = useState('');
  const [poiAction, setPoiAction] = useState('');
  const [autoMove, setAutoMove] = useState(false);
  const [remotePlayers, setRemotePlayers] = useState<ZonePresence[]>([]);
  const presenceChannelRef = useRef<null>(null);
  const presencePlayerIdRef = useRef<string>('');
  const currentZone = getZone(player.zoneId);
  const environment = getZoneEnvironment(currentZone, player.worldThreat, player.worldResources, player.explorationCount);
  const zoneNpcs = getZoneNpcs(currentZone, player.worldThreat, player.worldResources, player.explorationCount);
  const localFaction = currentZone.faction === 'Neutral' ? null : player.factionStates.find(f => f.faction === currentZone.faction);
  const factionPressure = getZoneFactionPressure(currentZone, localFaction?.influence ?? 100);
  const activeFactionInfluence = currentZone.faction === 'Neutral' ? 100 : (localFaction?.influence ?? 100);
  const zoneModifiers = getZoneDynamicModifiers(currentZone, player.worldThreat, player.worldResources, player.factionStates.find(f=>f.faction===player.faction)?.influence??100);
  const environmentLabels = { dawn: 'Aube', day: 'Jour', dusk: 'Crépuscule', night: 'Nuit' } as const;
  const weatherLabels = { clear: 'Clair', mist: 'Brume', storm: 'Tempête', frost: 'Gel' } as const;
  const equipped = getEquippedCard(player);  const nearestPoi = getNearestPoi(currentZone, worldTile);
  const getNpcMemory = (npcId:string) => player.npcMemories.find(memory => memory.npcId === npcId);
  const nearestNpc = zoneNpcs.reduce((nearest,npc)=>{const distance=Math.abs(npc.x-worldTile.x)+Math.abs(npc.y-worldTile.y);return distance<nearest.distance?{npc,distance}:nearest;},{npc:zoneNpcs[0],distance:Number.POSITIVE_INFINITY});
  const playerRef = useRef(player);
  useEffect(() => { playerRef.current = player; }, [player]);
  const update = (next: typeof player) => { setPlayer(next); playerRef.current = next; savePlayer(next); void savePlayerApi(next); };
  const persistMovement = (tile: typeof worldTile) => {
    const next = { ...playerRef.current, worldTile: tile };
    playerRef.current = next;
    setPlayer(next);
    savePlayer(next);
    void savePlayerApi(next);
  };
  const upsertRemotePlayer = (entry: ZonePresence) => {
    const id = presencePlayerIdRef.current;
    if (!id || entry.playerId === id || !isFreshRemotePresence(entry)) return;
    setRemotePlayers(current => {
      const index = current.findIndex(player => player.playerId === entry.playerId);
      if (index < 0) return [...current, entry];
      const next = current.slice();
      next[index] = entry;
      return next;
    });
  };

  useEffect(() => {
    const existing = window.localStorage.getItem('freedomarena:presence:id');
    const id = existing ?? crypto.randomUUID();
    if (!existing) window.localStorage.setItem('freedomarena:presence:id', id);
    presencePlayerIdRef.current = id;
    let stopped = false;
    let stopPresence: (() => Promise<void>) | null = null;
    const join = async () => {
      const result = await joinZonePresence(player.zoneId, { playerId: id, name: player.name, zoneId: player.zoneId, worldTile: player.worldTile, faction: player.faction, updatedAt: Date.now() }, { onSync: players => { if (!stopped) setRemotePlayers(players.filter(entry => entry.playerId !== id && isFreshRemotePresence(entry))); }, onJoin: entry => { if (!stopped) upsertRemotePlayer(entry); }, onLeave: playerId => setRemotePlayers(current => current.filter(entry => entry.playerId !== playerId)) });
      if (stopped) { await result.stop(); return; }
      presenceChannelRef.current = result.channel;
      stopPresence = result.stop;
    };
    void join();
    return () => { stopped = true; setRemotePlayers([]); presenceChannelRef.current = null; if (stopPresence) void stopPresence(); };
  }, [player.zoneId]);

  useEffect(() => {
    const id = presencePlayerIdRef.current;
    if (!id) return;
    void updateZonePresence(presenceChannelRef.current, { playerId: id, name: player.name, zoneId: player.zoneId, worldTile: player.worldTile, faction: player.faction, updatedAt: Date.now() });
  }, [player.name, player.zoneId, player.worldTile.x, player.worldTile.y, player.faction]);
  const worldEventFactionInfluence = player.factionStates.find(f => f.faction === currentZone.faction)?.influence ?? 100;
  useEffect(() => {
    const timer = window.setInterval(() => {
      setWorldEventAge(age => {
        if (age + 1 < worldEvent.duration) return age + 1;
        const zone = getZone(player.zoneId);
        const nextEvent = generateWorldEvent(zone, player.worldThreat, player.worldResources, player.explorationCount, worldEventFactionInfluence);
        setWorldEvent(nextEvent);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [player.zoneId, player.worldThreat, player.worldResources, player.explorationCount, worldEventFactionInfluence, worldEvent.duration]);

  useEffect(() => {
    if (!autoMove || !waypoint) return;
    const path = findTilePath(worldTile, waypoint);
    if (path.length <= 1) {
      setAutoMove(false);
      setPathLength(0);
      const eventPoint = getWorldEventPoint(worldEvent);
      const currentPlayer = playerRef.current;
      if (worldTile.x === eventPoint.x && worldTile.y === eventPoint.y) {
        const next = applyWorldEventState(currentPlayer, worldEvent.effect, worldEvent.intensity, worldEvent.faction);
        update(next);
        setWorldMessage('Territorial event triggered: ' + worldEvent.title);
        setWorldEvent(generateWorldEvent(currentZone, next.worldThreat, next.worldResources, next.explorationCount, next.factionStates.find(f => f.faction === currentZone.faction)?.influence ?? 100));
        setWaypoint(null);
        setSelectedSignal(null);
        return;
      }
      const poi = getNearestPoi(currentZone, worldTile);
      const npc = zoneNpcs.find(candidate => candidate.x === worldTile.x && candidate.y === worldTile.y);
      if (poi && poi.distance === 0) {
        const interaction = interactWithPoi(currentZone, poi.index);
        if (interaction) {
          setPoiMessage('POI reached: ' + interaction.name);
          setPoiAction(interaction.action);
          const modifiers = getZoneDynamicModifiers(currentZone, currentPlayer.worldThreat, currentPlayer.worldResources, currentPlayer.factionStates.find((f: { faction: Faction; influence: number }) => f.faction === player.faction)?.influence ?? 100);
          const next = applyPoiReward(currentPlayer, interaction.action, { resourceYield: modifiers.resourceYield, encounterChance: modifiers.encounterChance }, currentZone.id + ':' + poi.index);
          update(next);
          setScenario(generateScenario(currentZone, next.level, next.explorationCount));
          setWorldEvent(generateWorldEvent(currentZone, next.worldThreat, next.worldResources, next.explorationCount));
          setWorldMessage('POI interaction resolved: ' + interaction.action);
        }
      } else if (npc) {
        const interaction = interactWithNpc(npc, currentPlayer.worldThreat, currentPlayer.worldResources);
        const next = applyNpcInteraction(currentPlayer, npc.faction as Faction, interaction.action, npc.id);
        update(next);
        setWorldMessage('NPC interaction resolved: ' + interaction.message);
        setScenario(generateScenario(currentZone, next.level, next.explorationCount));
        setWorldEvent(generateWorldEvent(currentZone, next.worldThreat, next.worldResources, next.explorationCount));
      }
      setWaypoint(null);      setSelectedSignal(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setWorldTile(path[1]);
      persistMovement(path[1]);
      setPathLength(path.length - 2);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [autoMove, waypoint, worldTile, currentZone, zoneNpcs, worldEvent]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const api = await loadPlayerApi();
      if (cancelled) return;
      if (api.player) {
        savePlayer(api.player);
        setPlayer(api.player);
        setWorldTile(api.player.worldTile);
        return;
      }
      void savePlayerApi(player);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const chooseFaction = (faction: Faction) => update({ ...player, faction });
  const moveTo = (zoneId: string) => { const zone=getZone(zoneId); if(canEnterZone(player.level,zone)) { const next={...player,zoneId:zone.id,lastDiscovery:`Arrived at ${zone.name}`,worldTile:{x:30,y:20}}; setWorldTile(next.worldTile); setWaypoint(null); setAutoMove(false); setPathLength(0); update(next); } };
  const doExplore = () => update(explore(player));
  const startCombat = () => { const faction=currentZone.faction==='Neutral'?player.faction:currentZone.faction; const modifiers=getZoneDynamicModifiers(currentZone,player.worldThreat,player.worldResources,player.factionStates.find(f=>f.faction===player.faction)?.influence??100); setCombat(createEncounter(player.level,currentZone.level,{...(equipped??{}),threat:player.worldThreat,faction,encounterChance:modifiers.encounterChance})); };
  const resolveCombatAction = (next: CombatState) => {
    setCombat(next);
    if(next.status==='victory'){
      let reward=applyCombatOutcome(grantArenaReward(player),true,next.enemy.level);
      if(equipped){ reward={...reward,cards:reward.cards.map(c=>c.id===equipped.id?upgradeCard(c,getCombatReward(next)):c)}; }
      setLastCardXp(equipped?getCombatReward(next):0); update(reward);
    }
  };
  const attack = () => {
    if(!combat)return;
    resolveCombatAction(playerAttack(combat));
  };

  const siteHeader = <header className="fa-topbar">
    <a className="fa-brand" href="#top" aria-label="Freedom Arena — accueil"><span className="fa-brand-emblem">✦</span><span className="fa-brand-wordmark"><strong>FREEDOM ARENA</strong><small>REALMS OF THE ECLIPSE</small></span></a>
    <nav className="fa-nav" aria-label="Navigation principale"><a href="#world">Le monde</a><a href="#arena">Arène</a><a href="#economy">Économie</a><a href="#collection">Collection</a><a href="#quests">Quêtes</a></nav>
    <span className="fa-online"><i /> UNIVERS PERSISTANT</span>
  </header>;

  if(creating)return <main className="shell fa-shell" id="top">{siteHeader}
    <section className="fa-landing fa-landing-create">
      <div className="fa-landing-copy"><span className="eyebrow">MMORPG TACTIQUE · FANTASY ORIENTALE</span><h2>Éveillez votre <em>destin.</em></h2><p>Franchissez le voile de l’Éclipse. Explorez des royaumes anciens, choisissez votre faction et écrivez votre légende.</p><div className="fa-world-tags"><span>✧ Monde persistant</span><span>⚔ Combat tactique</span><span>◈ Économie de joueurs</span></div></div>
      <div className="fa-create-card"><span className="eyebrow">NOUVEAU VOYAGEUR</span><h3>Votre légende commence ici</h3><p>Choisissez le nom qui sera gravé dans les chroniques.</p><form onSubmit={e=>{e.preventDefault();const n=name.trim();if(!n)return;update({...player,name:n});setCreating(false);}}><label htmlFor="player-name">Nom du personnage</label><input id="player-name" value={name} onChange={e=>setName(e.target.value)} maxLength={24} autoFocus placeholder="Votre nom de héros"/><button className="fa-primary-cta" type="submit" disabled={!name.trim()}>Entrer dans le royaume <span>↗</span></button></form></div>
      <div className="fa-portal-art" aria-hidden="true"><div className="fa-portal-halo"/><div className="fa-portal-ring fa-ring-one"/><div className="fa-portal-ring fa-ring-two"/><div className="fa-portal-core"><span>✧</span></div><div className="fa-portal-orbit">◈</div></div>
    </section>
  </main>;

  return <main className="shell fa-shell" id="top">{siteHeader}
  <section className="fa-landing">
    <div className="fa-landing-copy"><span className="eyebrow">MMORPG TACTIQUE · FANTASY ORIENTALE</span><h2>Le monde se forge <em>par vos choix.</em></h2><p>Des cités oubliées aux terres de l’Éclipse, chaque expédition façonne votre histoire. Rassemblez des alliés, maîtrisez les arts anciens et imposez votre légende.</p>
      <div className="fa-landing-actions"><a className="fa-primary-cta" href="#world">Explorer le monde <span>↗</span></a><a className="fa-secondary-cta" href="#arena">Rejoindre l’arène</a></div>
      <div className="fa-world-tags"><span>✧ Exploration libre</span><span>⚔ Combats tactiques</span><span>◈ Artisanat & marché</span></div>
    </div>
    <div className="fa-portal-art" aria-hidden="true"><div className="fa-portal-halo"/><div className="fa-portal-ring fa-ring-one"/><div className="fa-portal-ring fa-ring-two"/><div className="fa-portal-core"><span>✧</span></div><div className="fa-portal-orbit">◈</div><span className="fa-portal-caption">THE ECLIPSE GATE</span></div>
    <aside className="fa-player-card"><span className="eyebrow">VOYAGEUR</span><strong>{player.name}</strong><span className="fa-player-rank">Niveau {player.level} · {player.faction}</span><div className="fa-player-divider"/><div className="fa-player-stats"><span><b>{player.xp}</b><small>EXPÉRIENCE</small></span><span><b>{player.victories}</b><small>VICTOIRES</small></span><span><b>{player.fusionMaterials}</b><small>FRAGMENTS</small></span></div>
      {equipped&&<div className="fa-equipped-mini"><small>ARTEFACT ÉQUIPÉ</small><b>{equipped.name}</b><span>{equipped.rarity} · Lv {equipped.level}</span></div>}
    </aside>
  </section>
  <nav className="fa-quicknav" aria-label="Accès rapide"><a href="#world"><span>✧</span> Monde</a><a href="#arena"><span>⚔</span> Combat</a><a href="#factions"><span>◈</span> Factions</a><a href="#economy"><span>⌘</span> Économie</a><a href="#collection"><span>✦</span> Artefacts</a></nav>
  <section className="fa-command-hud" aria-label="Interface de commandement du personnage">
    <div className="fa-hud-identity">
      <span className="fa-hud-avatar" aria-hidden="true">✦</span>
      <div><small>VOYAGEUR · NIVEAU {player.level}</small><strong>{player.name}</strong><span>{player.faction} · {currentZone.name}</span></div>
    </div>
    <div className="fa-hud-vitals">
      <div className="fa-hud-stat"><small>EXPÉRIENCE</small><strong>{player.xp.toLocaleString('fr-FR')} <i>XP</i></strong></div>
      <div className="fa-hud-stat"><small>VICTOIRES</small><strong>{player.victories}</strong></div>
      <div className="fa-hud-stat"><small>FRAGMENTS</small><strong>{player.fusionMaterials}</strong></div>
      <div className="fa-hud-stat"><small>MENACE</small><strong className="fa-threat-value">{player.worldThreat}</strong></div>
    </div>
    <div className="fa-hud-resources">
      <span><i>◆</i> {player.inventory.reduce((sum,stack)=>sum+stack.quantity,0)} <small>RESSOURCES</small></span>
      <span><i>◈</i> {player.artifacts.length} <small>ARTEFACTS</small></span>
      <span><i>⌖</i> {player.quests.filter(quest=>!quest.completed).length} <small>OBJECTIFS</small></span>
    </div>
    {combat&&<div className={`fa-hud-combat ${combat.status}`}>
      <span>⚔ {combat.enemy.name}</span>
      <div><small>VOUS</small><b>{combat.player.hp}/{combat.player.maxHp} PV</b></div>
      <div><small>ENNEMI</small><b>{combat.enemy.hp}/{combat.enemy.maxHp} PV</b></div>
      <span>{combat.status==='active'?'COMBAT EN COURS':combat.status==='victory'?'VICTOIRE':'DÉFAITE'}</span>
    </div>}
  </section>
  <section className="panel" id="world"><div><span className="eyebrow">WORLD / EXPLORATION</span><h2>{currentZone.name}</h2><p>{currentZone.description}</p><div className="world-layout"><div className="world-map"><BabylonWorldCanvas zoneId={player.zoneId} waypoint={waypoint} worldTile={worldTile} worldThreat={player.worldThreat} worldResources={player.worldResources} explorationCount={player.explorationCount} buildings={player.buildings} factionInfluence={activeFactionInfluence} worldEvent={worldEvent} worldEventAge={worldEventAge} remotePlayers={remotePlayers} onSignalSelect={setSelectedSignal} onTileMove={(x,y)=>{if(!canWalkTile(x,y)){setWorldMessage(`Blocked path: ${getTile(x,y).kind} terrain.`);return;}setWaypoint({x,y});setAutoMove(true);setWorldMessage(`Route planned to ${x}, ${y}.`)}} />{zones.map(zone=><button key={zone.id} className={zone.id===player.zoneId?'zone-node active':'zone-node'} disabled={getZoneStatus(player.level,zone,player.zoneId)==='locked'} onClick={()=>moveTo(zone.id)}><strong>{zone.name}</strong><span>Lv {zone.level} · {zone.faction}</span></button>)}</div><div className="zone-info"><p><strong>Tile:</strong> {worldTile.x}, {worldTile.y} · <strong>World:</strong> {worldMessage}</p>{waypoint&&<p><strong>Waypoint:</strong> {waypoint.x}, {waypoint.y} · <strong>Path:</strong> {pathLength} steps</p>}{nearestPoi&&<p><strong>Nearest POI:</strong> {nearestPoi.name} · distance {nearestPoi.distance}</p>}{selectedSignal&&<p><strong>Signal:</strong> {selectedSignal.name} · {selectedSignal.type.toUpperCase()} · {selectedSignal.x}, {selectedSignal.y}</p>}{nearestNpc.npc&&<p><strong>Nearest faction NPC:</strong> {nearestNpc.npc.name} · {nearestNpc.npc.activity} · distance {nearestNpc.distance}{getNpcMemory(nearestNpc.npc.id)&&<> · Trust {getNpcMemory(nearestNpc.npc.id)!.trust} · {getNpcMemory(nearestNpc.npc.id)!.affinity}</>}</p>}{selectedSignal&&<div className="signal-actions"><button type="button" onClick={()=>{setWaypoint({x:selectedSignal.x,y:selectedSignal.y});setAutoMove(true);setWorldMessage('Waypoint set: '+selectedSignal.name);}}>Navigate to signal</button>{selectedSignal.type==='npc'&&<button type="button" disabled={Math.abs(selectedSignal.x-worldTile.x)+Math.abs(selectedSignal.y-worldTile.y)>2} onClick={()=>{const npc=zoneNpcs.find(n=>n.x===selectedSignal.x&&n.y===selectedSignal.y);if(!npc)return;const result=interactWithNpc(npc,player.worldThreat,player.worldResources);const next=applyNpcInteraction(player,npc.faction as Faction,result.action,npc.id);update(next);setWorldMessage(result.message);setSelectedSignal(null);}}>{Math.abs(selectedSignal.x-worldTile.x)+Math.abs(selectedSignal.y-worldTile.y)<=2?'Resolve NPC action':'Move closer'}</button>}{selectedSignal.type==='event'&&<button type="button" disabled={Math.abs(selectedSignal.x-worldTile.x)+Math.abs(selectedSignal.y-worldTile.y)>0} onClick={()=>{const next=applyWorldEventState(player,worldEvent.effect,worldEvent.intensity,worldEvent.faction);update(next);setWorldEvent(generateWorldEvent(currentZone,next.worldThreat,next.worldResources,next.explorationCount,activeFactionInfluence));setWorldMessage('World event resolved: '+worldEvent.title);setWorldEventAge(0);setWaypoint(null);setAutoMove(false);setSelectedSignal(null);}}>Resolve event</button>}{selectedSignal.type==='poi'&&<button type="button" disabled={Math.abs(selectedSignal.x-worldTile.x)+Math.abs(selectedSignal.y-worldTile.y)>0} onClick={()=>{const poiIndex=currentZone.pointsOfInterest.findIndex(name=>name===selectedSignal.name);if(poiIndex<0)return;const interaction=interactWithPoi(currentZone,poiIndex);if(!interaction)return;const modifiers=getZoneDynamicModifiers(currentZone,player.worldThreat,player.worldResources,player.factionStates.find(f=>f.faction===player.faction)?.influence??100);const next=applyPoiReward(player,interaction.action,{resourceYield:modifiers.resourceYield,encounterChance:modifiers.encounterChance},currentZone.id+':'+poiIndex);update(next);setPoiMessage('POI resolved: '+interaction.name);setPoiAction(interaction.action);setSelectedSignal(null);setWorldMessage('POI action resolved: '+interaction.action);}}>{worldTile.x===selectedSignal.x&&worldTile.y===selectedSignal.y?'Resolve POI action':'Move to POI'}</button>}</div>}{nearestNpc.npc&&<button type="button" disabled={nearestNpc.distance>2} onClick={()=>{const result=interactWithNpc(nearestNpc.npc,player.worldThreat,player.worldResources);update(applyNpcInteraction(player,nearestNpc.npc.faction as Faction,result.action,nearestNpc.npc.id));setWorldMessage(result.message);}}>{nearestNpc.distance<=2?'Interact with NPC':'Move closer to interact'}</button>}{poiMessage&&<p><strong>Discovery:</strong> {poiMessage} · <strong>Action:</strong> {poiAction}</p>}<p><strong>Faction:</strong> {currentZone.faction} · <strong>Required level:</strong> {currentZone.level}</p><p><strong>Points of interest:</strong> {currentZone.pointsOfInterest.join(' · ')}</p><div className="actions"><button onClick={doExplore}>Explore this zone</button><button onClick={startCombat} disabled={combat?.status==='active'}>Enter combat</button></div>{player.lastDiscovery&&<p><strong>Latest discovery:</strong> {player.lastDiscovery}</p>}</div></div></div></section>
  <section className="panel" id="arena"><div><span className="eyebrow">ARENA / COMBAT</span><h2>{combat?combat.enemy.name:'No active encounter'}</h2>{!combat&&<p>Start an arena encounter from the current zone.</p>}{combat&&<><p><strong>You:</strong> {combat.player.hp}/{combat.player.maxHp} HP · ATK {combat.player.attack} · DEF {combat.player.defense}</p><p><strong>Enemy:</strong> {combat.enemy.hp}/{combat.enemy.maxHp} HP · ATK {combat.enemy.attack} · DEF {combat.enemy.defense}</p><p className="combat-telemetry"><strong>ÉLAN :</strong> {combat.momentum}/3 · <strong>ÉTAT :</strong> {combat.enemyStunned?'SONNÉ · ':''}{(combat.enemyEffects.bleed??0)>0?`SAIGNEMENT ${combat.enemyEffects.bleed} · `:''}{(combat.enemyEffects.weakened??0)>0?`AFFAIBLI ${combat.enemyEffects.weakened}`:'STABLE'}</p><div className="actions">{combat.status==='active'&&<><button onClick={attack} disabled={combat.turn!=='player'}>Attaque</button><button onClick={()=>resolveCombatAction(playerGuard(combat))} disabled={combat.turn!=='player'}>Garde</button><button onClick={()=>resolveCombatAction(playerHeavyStrike(combat))} disabled={combat.turn!=='player'||combat.heavyCooldown>0}>Frappe lourde{combat.heavyCooldown>0?`· ${combat.heavyCooldown}`:''}</button></>}{combat.status!=='active'&&<button onClick={()=>setCombat(null)}>Quitter le combat</button>}</div><p>{combat.log.slice(-3).join(' · ')}</p>{combat.status==='victory'&&<><p><strong>RPGQG reward:</strong> +{getCombatReward(combat)} XP + 1 card.</p><p><strong>Combat summary:</strong> {getCombatSummary(combat).rounds} rounds · {getCombatSummary(combat).damageDealt} damage dealt · {getCombatSummary(combat).damageTaken} damage taken.</p></>}{combat.status==='defeat'&&<p><strong>Defeat.</strong> No card reward granted.</p>}</>}</div></section>
  <section className="panel" id="travel"><div><span className="eyebrow">TRAVEL</span><h2>Reachable zones</h2></div><div className="actions">{getReachableZones(player.zoneId).map(zone=><button key={zone.id} disabled={!canEnterZone(player.level,zone)} onClick={()=>moveTo(zone.id)}>{zone.name} · Lv {zone.level}</button>)}</div><p>World zones: {zones.length}</p></section>
  <section className="panel" id="factions"><div><span className="eyebrow">FACTION</span><h2>Choose your allegiance</h2></div><div className="actions">{factions.map(f=><button className={player.faction===f?'selected':''} key={f} onClick={()=>chooseFaction(f)}>{f}</button>)}</div><p>Current faction: <strong>{player.faction}</strong></p></section>
        <section id="tactical-hud" className="panel hud-layer"><div><span className="eyebrow">TACTICAL HUD · LAYERED / 3D READY</span><h2>{environmentLabels[environment.cycle]} · {weatherLabels[environment.weather]}</h2><div className="hud-strip"><div className="hud-chip"><b>ZONE</b><span>{currentZone.name}</span></div><div className="hud-chip"><b>FACTION</b><span>{factionPressure.status}</span></div><div className="hud-chip"><b>THREAT</b><span>{player.worldThreat}</span></div><div className="hud-chip"><b>PRESSURE</b><span>{factionPressure.pressure}</span></div></div><div className="environment-grid"><article><strong>Cycle</strong><span>{environmentLabels[environment.cycle]}</span></article><article><strong>Météo</strong><span>{weatherLabels[environment.weather]}</span></article><article><strong>Contrôle</strong><span>{getFactionPressureLabel(factionPressure)}</span></article><article><strong>Rencontres</strong><span>{zoneModifiers.encounterChance}%</span></article></div><div className="hud-radar"><span className="radar-ring ring-a"/><span className="radar-ring ring-b"/><span className="radar-core"/><span className="radar-label">WORLD SYNC</span><i className="radar-sweep"/></div><p>HUD superposé : environnement, contrôle territorial, menace et pression alimentent la même couche de simulation pour les futurs VFX et scènes 3D.</p></div></section>
  <MotionPreviewPanel />
<section className="panel" id="contacts"><div><span className="eyebrow">NPC RELATIONSHIPS</span><h2>Faction contacts</h2><p>Trust and affinity persist with the player save.</p></div><div className="faction-grid">{zoneNpcs.map(npc=>{const memory=getNpcMemory(npc.id);return <article className="faction-state" key={npc.id}><strong>{npc.name}</strong><span>{npc.role} · {npc.activity}</span><span>Trust {memory?.trust??0} · {memory?.affinity??'neutral'}</span><span>Encounters {memory?.encounters??0}</span></article>;})}</div></section>
<section className="panel" id="world-state"><div><span className="eyebrow">WORLD STATE · LAYERS</span><h2>Persistent simulation</h2><p>Threat {player.worldThreat} · Resources {player.worldResources}</p><div className="faction-grid">{player.factionStates.map(f=><article className="faction-state" key={f.faction}><strong>{f.faction}</strong><span>Influence {f.influence}</span><span>Reputation {f.reputation}</span></article>)}</div></div></section>
  <section className="panel" id="world-event"><div><span className="eyebrow">EMERGENT WORLD EVENT</span><h2>{worldEvent.title}</h2><p>{worldEvent.description}</p><small>{worldEvent.faction} · Intensity {worldEvent.intensity} · Effect {worldEvent.effect} · Phase {getWorldEventPhase(worldEvent,worldEventAge).toUpperCase()} · Lifetime {worldEventAge}/{worldEvent.duration}</small><div className="quest-progress"><i style={{width:""+getWorldEventProgress(worldEvent,worldEventAge)+"%"}} /></div><div className="actions"><button type="button" onClick={()=>{const eventPoint = getWorldEventPoint(worldEvent);setWaypoint(eventPoint);setAutoMove(true);setWorldMessage('Route to event: '+worldEvent.title);}}>Navigate to event</button><button type="button" onClick={()=>{const next=applyWorldEventState(player,worldEvent.effect,worldEvent.intensity,worldEvent.faction);update(next);setWorldEvent(generateWorldEvent(currentZone,next.worldThreat,next.worldResources,next.explorationCount,activeFactionInfluence));setWorldMessage('World event resolved: '+worldEvent.title);setWorldEventAge(0);}}>Resolve now</button></div><p className="event-signal">◈ EVENT SIGNAL · intensity {worldEvent.intensity}</p></div></section>
<section className="panel" id="scenario"><div><span className="eyebrow">DYNAMIC SCENARIO</span><h2>{scenario.title}</h2><p>{scenario.description}</p><small>Threat {zoneModifiers.threat} · Yield {zoneModifiers.resourceYield} · Encounter {zoneModifiers.encounterChance}%</small><div className="scenario-choices">{scenario.choices.map((choice,index)=><button key={choice} type="button" onClick={()=>{const next=applyScenarioChoice(player,index);update(next);setWorldMessage('Scenario choice: '+choice);setScenario(generateScenario(currentZone,next.level,next.explorationCount,index+1));}}>{choice}</button>)}</div></div></section>
<section className="panel" id="economy"><div><span className="eyebrow">PLAYER ECONOMY · MARKET INDEX</span><h2>Comptoir des ressources</h2><p>Prix indicatifs calculés selon la rareté locale et le stock détenu. Aucun achat ni vente réel n’est exécuté à ce stade.</p><div className="faction-grid">{(Object.keys(RESOURCE_CATALOG) as Array<keyof typeof RESOURCE_CATALOG>).map(itemId=>{const quote=getMarketQuote(player,itemId);return <article className="faction-state" key={itemId}><strong>{RESOURCE_CATALOG[itemId].name}</strong><span>Indice : {quote.scarcity.toFixed(2)}×</span><span>Achat théorique : {quote.buyPrice} crédits</span><span>Rachat théorique : {quote.sellPrice} crédits</span><span>Stock détenu : {quote.owned}</span></article>;})}</div><small>Les crédits et ordres de marché ne sont pas encore activés. Les prix affichés ne modifient pas l’inventaire.</small></div></section><section className="panel" id="crafting"><div><span className="eyebrow">ECONOMY · INVENTORY / PROFESSIONS / ARTIFACTS</span><h2>Atelier & ressources</h2><p>Inventaire persisté dans la sauvegarde du joueur. Les POI de chaque biome fournissent leurs matières premières.</p><div className="faction-grid">{player.inventory.map(stack=><article className="faction-state" key={stack.itemId}><strong>{RESOURCE_CATALOG[stack.itemId].name}</strong><span>Quantité : {stack.quantity}</span></article>)}</div><h3>Métiers</h3><div className="faction-grid">{player.professions.map(profession=><article className="faction-state" key={profession.profession}><strong>{PROFESSION_CATALOG[profession.profession]}</strong><span>Niveau {profession.level} · {profession.xp} XP</span></article>)}</div><h3>Structures du joueur</h3><div className="faction-grid">{player.buildings.filter(building=>building.zoneId===player.zoneId).map(building=><article className="faction-state" key={building.id}><strong>Atelier niveau {building.level}</strong><span>Position {building.x}, {building.y}</span><span>Actif dans cette zone</span></article>)}</div><div className="actions"><button type="button" disabled={player.buildings.some(building=>building.type==='workshop'&&building.zoneId===player.zoneId)||(player.inventory.find(s=>s.itemId==='wood')?.quantity??0)<6||(player.inventory.find(s=>s.itemId==='stone')?.quantity??0)<4} onClick={()=>update(buildWorkshop(player))}>Construire un atelier · 6 bois + 4 pierres</button></div><h3>Recettes disponibles</h3><p>{player.buildings.some(building=>building.type==='workshop'&&building.zoneId===player.zoneId)?'Atelier disponible dans cette zone.':'Construisez un atelier dans cette zone pour fabriquer des artefacts.'}</p><div className="actions"><button type="button" disabled={!player.buildings.some(building=>building.type==='workshop'&&building.zoneId===player.zoneId)||(player.inventory.find(s=>s.itemId==='crystal_shard')?.quantity??0)<3||(player.inventory.find(s=>s.itemId==='fiber')?.quantity??0)<2} onClick={()=>update(craftArtifact(player,'crystal_focus'))}>Créer Focaliseur d’éclipse · 3 cristaux + 2 fibres</button><button type="button" disabled={!player.buildings.some(building=>building.type==='workshop'&&building.zoneId===player.zoneId)||(player.inventory.find(s=>s.itemId==='iron_ore')?.quantity??0)<4||(player.inventory.find(s=>s.itemId==='stone')?.quantity??0)<2} onClick={()=>update(craftArtifact(player,'iron_relic'))}>Créer Relique de fer · 4 minerais + 2 pierres</button></div><h3>Artefacts possédés</h3>{player.artifacts.length===0?<p>Aucun artefact fabriqué.</p>:<div className="faction-grid">{player.artifacts.map(artifact=><article className="faction-state" key={artifact.id}><strong>{artifact.name}</strong><span>{artifact.rarity} · Puissance {artifact.power}</span></article>)}</div>}</div></section><section className="panel" id="quests"><div><span className="eyebrow">QUEST LOG</span><h2>Frontier objectives</h2></div><div className="quests">{player.quests.map(quest=><article className={quest.completed?'quest completed':'quest'} key={quest.id}><strong>{quest.title}</strong><span>{quest.description}</span><div className="quest-progress"><i style={{width:`${Math.min(100,Math.round((quest.progress/quest.target)*100))}%`}} /></div><small>{quest.progress}/{quest.target} · {quest.completed?'Completed':'In progress'}</small></article>)}</div></section>
<section className="panel" id="collection"><div><span className="eyebrow">RPGQG CARDS · EQUIPMENT / FUSION</span><h2>Collection</h2></div>{player.cards.length===0?<p>No cards yet. Win an arena fight.</p>:<div className="cards">{player.cards.map(card=><article className={card.id===player.equippedCardId?'card-equipped':''} key={card.id}><strong>{card.name}</strong><span>{card.rarity} · Lv {card.level}</span><div className="card-stats"><span>⚔ Power <b>{card.power}</b></span><span>🛡 Defense <b>{card.defense}</b></span><span>❤ Vitality <b>{card.vitality}</b></span><span>★ XP <b>{card.xp}/100</b></span></div><div className="actions"><button onClick={()=>update(equipCard(player,card.id===player.equippedCardId?null:card.id))}>{card.id===player.equippedCardId?'Unequip':'Equip'}</button>{fusionSourceId===null?<button disabled={!player.cards.some(other=>other.id!==card.id&&other.rarity===card.rarity)} onClick={()=>setFusionSourceId(card.id)}>Fuse</button>:fusionSourceId===card.id?<button onClick={()=>setFusionSourceId(null)}>Cancel fusion</button>:<button disabled={card.rarity==='Legendary'||player.cards.find(other=>other.id===fusionSourceId)?.rarity!==card.rarity||player.fusionMaterials<getCardFusionCost(card.rarity)} onClick={()=>{const next=fuseCards(player,fusionSourceId,card.id);if(next!==player){update(next);setFusionSourceId(null);}}}>Fuse with this ({getCardFusionCost(card.rarity)} materials)</button>}</div></article>)}</div>}</section></main>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
document.documentElement.dataset.freedomArenaBooted = 'true';