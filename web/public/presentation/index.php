<?php
declare(strict_types=1);
$pageTitle = 'Freedom Arena — Tactical RPG & univers persistant';
$pageDescription = 'Freedom Arena : un univers de jeu tactique mêlant exploration, progression et affrontements stratégiques.';
?>
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="<?= htmlspecialchars($pageDescription, ENT_QUOTES, 'UTF-8') ?>">
<meta name="theme-color" content="#071521">
<title><?= htmlspecialchars($pageTitle, ENT_QUOTES, 'UTF-8') ?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/site.css">
<script src="assets/js/site.js" defer></script>
</head>
<body>
<header class="site-header">
 <a class="brand" href="./" aria-label="Freedom Arena accueil"><span class="mark">F<span>A</span></span><span>FREEDOM<strong>ARENA</strong><small>TACTICAL RPG · LIVING WORLD</small></span></a>
 <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Ouvrir le menu"><i></i><i></i></button>
 <nav id="main-nav"><a href="#univers">Univers</a><a href="#gameplay">Gameplay</a><a href="#tech">Technologie</a><a href="#roadmap">Développement</a><a class="nav-cta" href="https://freedom-arena-tactics.base44.app" target="_blank" rel="noopener">Portail de démonstration ↗</a></nav>
</header>
<main>
<section class="hero">
 <div class="grid-bg"></div>
 <div class="hero-inner">
  <div class="hero-copy">
   <p class="eyebrow"><i></i> TACTICAL RPG · EXPLORATION · STRATÉGIE</p>
   <h1>Entrez dans l’arène.<br><em>Écrivez votre trajectoire.</em></h1>
   <p class="lead">Freedom Arena est un projet de jeu de rôle tactique orienté exploration, progression et affrontements stratégiques. Un monde structuré autour de territoires, de lieux d’intérêt, de personnages et de défis conçus pour évoluer avec les joueurs.</p>
   <div class="actions"><a class="button primary" href="https://freedom-arena-tactics.base44.app" target="_blank" rel="noopener">Ouvrir le portail ↗</a><a class="button secondary" href="#gameplay">Découvrir le gameplay ↓</a></div>
   <div class="meta"><span>01 <b>EXPLORER</b></span><span>02 <b>CONSTRUIRE</b></span><span>03 <b>COMBATTRE</b></span></div>
  </div>
  <div class="arena-art" aria-label="Composition géométrique abstraite représentant une arène"><div class="art-label">FA / TACTICAL SYSTEM <span>WORLD — 001</span></div><div class="orbit o1"></div><div class="orbit o2"></div><div class="orbit o3"></div><div class="core"></div><div class="art-foot">WORLD <span>TACTICS</span> EVOLUTION</div></div>
 </div>
 <div class="hero-bottom"><span>UNIVERS EN CONSTRUCTION</span><span>EXPLORATION → STRATÉGIE → PROGRESSION</span></div>
</section>
<div class="ticker"><span>MONDE ISOMÉTRIQUE</span> ✳ <span>COMBAT TACTIQUE</span> ✳ <span>PERSONNAGES</span> ✳ <span>ZONES & DONJONS</span> ✳ <span>ÉVOLUTION DU MONDE</span></div>
<section class="section intro" id="univers"><div class="section-grid"><div><p class="section-no">01 / L’UNIVERS</p><h2>Un terrain de jeu<br><em>à explorer et maîtriser.</em></h2></div><div><p class="big">Un univers composé de territoires, de villes, de points d’intérêt et de zones de combat.</p><p>L’exploration relie les espaces de jeu. Les rencontres, objectifs et adversaires donnent un sens tactique aux déplacements. La structure du monde est pensée pour accueillir des contenus et des systèmes progressivement enrichis.</p></div></div></section>
<section class="section dark" id="gameplay"><div class="section-heading"><div><p class="section-no">02 / BOUCLE DE JEU</p><h2>Explorer. Préparer.<br><em>Prendre l’avantage.</em></h2></div><p>Une boucle articulée autour de la découverte, de la préparation des unités et de décisions tactiques prises dans l’arène.</p></div><div class="cards">
 <article><b>01 / EXPLORATION</b><h3>Découvrir le monde</h3><p>Parcourir des environnements, repérer les lieux d’intérêt et identifier les zones présentant des opportunités ou des menaces.</p></article>
 <article><b>02 / PROGRESSION</b><h3>Développer son personnage</h3><p>Construire une progression de personnage et préparer ses capacités en fonction des objectifs et des situations rencontrées.</p></article>
 <article><b>03 / COMBAT</b><h3>Décider dans l’arène</h3><p>Aborder les affrontements comme des problèmes tactiques : positionnement, priorités, capacités et gestion des risques.</p></article>
</div></section>
<section class="section" id="tech"><div class="section-heading"><div><p class="section-no">03 / ARCHITECTURE TECHNIQUE</p><h2>Une base conçue<br><em>pour évoluer.</em></h2></div><p>La direction technique vise à séparer les responsabilités du client, des systèmes de jeu et des services de données afin de faciliter les évolutions.</p></div><div class="tech-grid">
 <article><div class="tech-art art-world">RENDER / 2D–3D <span>ISOMETRIC WORLD</span></div><h3>Rendu & environnements</h3><p>Direction visuelle isométrique 3D avec logique de grille 2D, tuiles de terrain et environnements modulaires.</p></article>
 <article><div class="tech-art art-engine">ENGINE / SYSTEMS <span>GAME SYSTEMS</span></div><h3>Systèmes de jeu</h3><p>Organisation des entités, états de jeu, interactions, combats, progression et comportements des personnages non joueurs.</p></article>
 <article><div class="tech-art art-data">WORLD / DATA <span>WORLD STRUCTURE</span></div><h3>Monde & données</h3><p>Structuration des zones, cartes, points d’intérêt et données persistantes avec une architecture de services découplée.</p></article>
</div></section>
<section class="section dark" id="roadmap"><div class="section-heading"><div><p class="section-no">04 / FEUILLE DE ROUTE</p><h2>Construire par étapes.<br><em>Valider chaque système.</em></h2></div><p>Les étapes décrivent les axes de travail du projet, et non une déclaration de fonctionnalités déjà livrées.</p></div><div class="roadmap">
 <article><span>PHASE 01</span><h3>Fondations</h3><p>Stabiliser le socle applicatif, les données de jeu et les contrôles qualité.</p></article>
 <article><span>PHASE 02</span><h3>Monde jouable</h3><p>Consolider la carte, les déplacements, les zones et les interactions essentielles.</p></article>
 <article><span>PHASE 03</span><h3>Combat & progression</h3><p>Intégrer les règles tactiques, les personnages, les adversaires et les boucles de progression.</p></article>
 <article><span>PHASE 04</span><h3>Enrichissement</h3><p>Améliorer les contenus, les effets visuels, l’équilibrage et les performances.</p></article>
</div></section>
<section class="cta"><p class="section-no">FREEDOM ARENA / PORTAIL</p><h2>La prochaine étape<br><em>se joue dans l’arène.</em></h2><p>Consultez le portail de démonstration et suivez l’évolution du projet. Les fonctions accessibles dépendent de l’état réel de la version publiée.</p><div class="actions"><a class="button primary" href="https://freedom-arena-tactics.base44.app" target="_blank" rel="noopener">Accéder à la démonstration ↗</a><a class="button secondary" href="https://github.com/LAEYES/freedom-arena" target="_blank" rel="noopener">Dépôt GitHub ↗</a></div><small>État éditorial : présentation du projet et de ses orientations. Les objectifs, architectures cibles et axes de développement ne constituent pas une preuve de disponibilité ou de validation technique.</small></section>
</main>
<footer><div class="footer-main"><a class="brand" href="./"><span class="mark">F<span>A</span></span><span>FREEDOM<strong>ARENA</strong><small>TACTICAL RPG · LIVING WORLD</small></span></a><p>Explorer avec méthode.<br>Jouer avec stratégie.<br>Construire un monde vivant.</p><a href="https://github.com/LAEYES/freedom-arena" target="_blank" rel="noopener">Dépôt GitHub ↗</a></div><div class="footer-bottom">© <?= date('Y') ?> Freedom Arena <span>Portail de présentation · Projet en développement</span></div></footer>
</body></html>