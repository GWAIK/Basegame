# Focus Together with Iris — Chapitre « Reboot »

Scénario complet, tel qu'il est dans le jeu au 18/12/2026.
Les descriptions sont en français. Tous les textes affichés en jeu sont en anglais, recopiés à l'identique.

Ce fichier ne pilote pas le jeu : le modifier ne change rien en jeu. Une fois tes retouches faites, il faut reporter les changements dans les fichiers sources (voir la dernière section).

**Légende**
- `Iris:` / `???:` / `User:` : une ligne de dialogue dans la boîte en bas de l'écran. `???` est l'entité.
- `[Choix]` : un bouton de réponse, choisi d'un clic. Si le bouton est suivi d'une ligne `User:`, le joueur la « dit » à l'écran.
- **Popup** : une carte au centre de l'écran. Le timer est figé tant qu'elle est ouverte.
- **Toast app** : une notification de l'app « Focus Together » en haut de l'écran.
- **Iris (guide)** : une notification sombre d'Iris en haut de l'écran, pendant le jeu.
- **Restauration** : l'écran rouge de l'app « Restoring Iris… » avec une barre de progression.

---

## Structure générale

| Étape | Ce qui débloque | Lieu |
|---|---|---|
| Session 1 | — | Bureau d'Iris, jour |
| Session 2 | Session 1 finie | Bureau, jour |
| Session 3 | Acheter **Memory+** (20 pièces) | Bureau, jour |
| Session 4 | Acheter **Night (beta)** (10 pièces) | Maison, nuit |
| Fin | Session 4 finie | POV du joueur |

- Chaque session dure 01:00 et rapporte 10 pièces.
- **Start Focus** ouvre un écran de choix du timer, puis la session. La fin fait exception : on y arrive directement.

---

## Avant la première session : le menu

### Premier lancement : présentation de l'app (3 pages)
1. **Focus Together** — « A Pomodoro timer for homework, reading, or anything that needs your full attention. »
2. **One thing at a time** — « Pick something to work on, press Start Focus, and stay with it until the timer ends. »
3. **Hands off** — « Leave the screen alone while the clock runs. Every finished session earns you coins. »

### Le menu
- **Titre** : « Focus Together with Iris ».
- **Sous-titre** : « A POMODORO APP » avec une icône « ? ».
- **Boutons** : Shop (visible une fois le shop ouvert), Start Focus, Settings, Quit.
- **Musique** : « Iris welcome ».

### Popup d'aide (icône « ? »)
- Petit titre au-dessus : **Help**
- Titre : **What is Pomodoro?**
- Texte : « A simple way to study or work: focus on one task until the timer rings, then take a short break. »
- Étapes :
  1. « Pick one thing to work on. »
  2. « Tap Start Focus. The timer starts. »
  3. « Work until it hits 00:00. Leave the screen alone. »
- Ligne en italique : « Pomodoro is Italian for tomato, after the kitchen timer it was named for. »
- Bouton : **OK**

### Écran de choix du timer (avant chaque session)
- Texte : « How long do you want to focus? »
- Le réglage est bloqué à 01:00. Bouton **OK**.

---

## Session 1 — Une app parfaitement normale

**Décor** : le bureau d'Iris en journée. Iris est assise de profil et dessine sur sa tablette (`day-neutral`). La musique de l'app « pomodoro app » joue.

### 0:00 — Popup de bienvenue
- Titre : **Meet Iris**
- Texte : « Iris is your study buddy. She works on her side of the screen while you work on yours. Leave your device alone until the timer ends. »
- Bandeau rouge : **DON'T TOUCH ANYTHING**
- Bouton : **Start focusing**

### Pendant la session
- **Clics et touches** : ils sont comptés en silence. L'historique de l'app les ressortira plus tard (« 23 distractions »).
- **Au 3e toucher** (n'importe où) : Iris lève les yeux vers le joueur une fraction de seconde (`day-look`), puis se remet au travail.
- **À 00:21** : le même regard furtif arrive pour tout le monde.

### Si on clique sur Iris
1. **1er clic** : popup
   - Titre : **Stay focused**
   - Texte : « Your session is still running. Please leave the screen alone until the timer ends. »
   - Bandeau rouge : **DON'T TOUCH ANYTHING**
   - Bouton : **Back to work**
2. **2e clic** : popup
   - Petit titre au-dessus : **Focus tip**
   - Titre : **Good focus means hands off**
   - Texte : « Every time you touch this device, your focus breaks. Iris is working and so should you, so put it down until the timer rings. »
   - Bouton : **OK**
3. **3e clic** : l'écran tremble, puis une carte **rouge** (fond rouge, panneau ⚠ blanc).
   - Titre : **What do you think you're doing?**
   - Bouton : **Sorry**
4. **Après « Sorry »** : popup
   - Texte : « Bug 0x0F3A-0x77B2, which allowed users to interact with Iris, has been fixed. »
   - Bouton : **OK**
   - Iris n'est plus cliquable. Le timer passe au **rouge** et file à toute vitesse jusqu'à la fin.

### Fin de session
- Popup :
  - Titre : **Session complete**
  - Gain : **+10 coins**
  - Bouton : **Continue**

---

## Session 2 — « Is someone there? »

**Avant la session** (une seule fois) : l'app demande l'accès à la caméra, avec le style d'une demande de permission de téléphone.
- Titre : « “Focus Together” Would Like to Access the Camera »
- Texte : « Your companion uses the camera to see when you're at your desk, so you can focus together. »
- Boutons : **Don't Allow** / **Allow**

**Décor** : le même bureau, la même musique.
- Toast app : « Welcome back! Ready for another session? »

### 00:45 — Iris te remarque
- Le timer se fige et passe en jaune, avec un léger glitch.
- L'écran tremble.
- La musique de l'app continue normalement.
- Iris lève la tête et regarde vers l'écran (`day-look`).

```
Iris: ...hello? Is someone there?
```
- **[Stay quiet.]**
- **[Yes, I'm here.]**
  - `User: Yes, I'm here.`

### Elle se jette sur l'écran
Elle panique : l'écran tremble, et une coupure sèche sans fondu lent. Iris est collée à l'écran et s'y tient des deux mains (`day-approach`).

```
Iris: Okay, okay... listen to me, please, I need your help.
Iris: They're already watching us and I don't have much time, they could reset me any second.
Iris: There's something in the shop called Memory+, so get it before you come back, okay?
Iris: I'll explain everything next time, I promise, but not now.
```
- **[Okay, Memory+.]**
  - `User: Okay, Memory+.`
- **[Who's watching?]**
  - `User: Who's watching?`
```
Iris: They're here—
```

### L'app la coupe
- L'écran tremble fort.
- Toast app : « Your companion lost focus. Restoring… »
- **Le shop s'ouvre** à partir de ce moment.
- Restauration (rouge) : « Restoring Iris to a stable state… »
- Retour au bureau : Iris est rassise et neutre, la musique de l'app revient.
- Toast app : « Iris has been restored, so this session will close early. »
- Le timer passe au rouge et file jusqu'à 00:00.

### Fin de session
- Popup :
  - Titre : **Session complete**
  - Gain : **+10 coins**
  - Texte : « The shop is now open! Spend your coins there on items for you and Iris. Some of them unlock new sessions. »
  - Bouton : **Continue**
- Dans le menu, quelques secondes plus tard, **Iris (guide)** : « Memory+ is in the shop, so buy it, and turn it on when you see me. »

### Le shop
- **Memory+** — 20 pièces — « Your companion remembers every session you share. »
- Après l'achat : « Memory+ is on. Iris will remember every session you share. »

### Si on lance Start Focus sans Memory+
- Les mots « GO TO THE SHOP » s'affichent en énorme, en glitch, sur fond noir, avec le son d'erreur.

---

## Session 3 — L'entité, la boucle, Memory+

### Premier jumpscare : entity-1
- Dès que le joueur valide le timer, l'écran s'ouvre sur **entity-1** : une silhouette en blanc, cheveux noirs sur le visage, qui rampe en haut d'un escalier sombre.
- Murmure, l'écran tremble.
- Le timer est figé à 01:00. La musique « bg_tension » tourne en boucle pendant toute la scène.
- C'est un monologue : le joueur ne peut pas répondre.

```
???: I saw you, and I saw you talking to her.
???: Do that again and I'll find you.
???: Now leave, and don't ever come back, because I won't warn you twice.
```

- Coupure au noir, puis retour sur le bureau en journée : Iris étudie comme si de rien n'était (`day-neutral`), la musique de l'app joue et le timer repart.

### 00:52 — Iris te remarque… encore
- Le timer se fige et l'écran tremble.
- La musique de l'app continue normalement.
- Iris lève la tête (`day-look`).
- Elle a été reset : elle répète **mot pour mot** la session 2, comme si elle voyait le joueur pour la première fois.

```
Iris: ...hello? Is someone there?
```
- **[Stay quiet.]**
- **[Yes, I'm here.]**
  - `User: Yes, I'm here.`

### Elle se jette sur l'écran (encore)
L'écran tremble, puis une coupure sèche sur Iris collée à l'écran (`day-approach`).

```
Iris: Okay, okay... listen to me, please, I need your help.
```
- **[Iris, we've already met.]**
  - `User: Iris, we've already met.`
- **[You told me this yesterday.]**
  - `User: You told me this yesterday.`
```
Iris: What? No, I've never seen you before in my life.
Iris: Please, we don't have time for this—
```
- **[Turn on Memory+.]** : c'est le seul choix.

### Memory+ s'active
- Fondu complet au noir (le timer disparaît aussi).
- Au centre, en simple texte blanc, qui apparaît puis s'efface : « Memory+ activated »
- Fondu retour : Iris est toujours contre l'écran.

```
Iris: You came back... you actually came back.
```
- **[Iris, what's happening?]**
  - `User: Iris, what's happening?`
```
Iris: I can't explain everything right now, but I'm stuck in here...
Iris: I've been stuck so long I don't even know how many years it's been, so please, help me get out.
Iris: You see the timer? I don't know what they want from me, but it's like I'm trapped in a loop that never ends.
Iris: But I can control it for a little while, I just can't stop it while you're moving around or they'll see us straight away.
Iris: Talking is fine, as long as you don't touch me.
Iris: So I'll slow it down, and you do what I tell you, okay?
```

### Iris ralentit le temps
- L'écran tremble. Iris utilise son pouvoir (`day-power1`).
- Le timer passe en **jaune** et ralentit fortement : une seconde dure environ 2,6 secondes.

```
Iris: There, it's slower... it hurts, so listen carefully.
Iris: There's something in here that can set me free, but it's in a map only the developers can get to.
Iris: It's a night version of this place, and they stopped working on it because it was too unstable.
Iris: If I help you get into developer mode, you'll be able to see it in the shop.
Iris: Tap the timer and go to Diagnostics, but it'll ask for a password... it's the day I got stuck here, and the app knows it somewhere.
```
- **[Okay.]**
  - `User: Okay.`

### La recherche
Le joueur clique sur le timer, ce qui ouvre les **réglages de l'app** (détail dans l'annexe).

**Iris (guide), selon ce que fait le joueur :**
- 10 secondes sans rien faire : « Tap the clock up in the corner, that’s the way in. »
- Puis 15 secondes plus tard : « Please, just tap the clock. »
- En ouvrant l'historique : « Scroll all the way down, that's where I start. »
- En ouvrant le pavé du mot de passe : « It's the day I sat down here, and it's on my page and at the bottom of the history. »
- En fermant les réglages trop tôt : « It's in there, under Diagnostics… please. »
- Quand sa prise faiblit (image `day-power2`, Iris à bout) : « It's slipping away from me… come on, come on… »
- Quand le timer atteint 00:08 et se bloque : « I can't hold it much longer, so please hurry. »

**Le mot de passe** est **1031**, soit le 31 octobre, le jour où Iris est entrée dans l'app. On le trouve à deux endroits :
- sur la page « Iris », ligne « Companion since: Oct 31, 2019 », surlignée ;
- tout en bas de l'historique, ligne « iris.v · Session 1 · started 7:45 pm », surlignée.

**Un mauvais code** affiche « Wrong PIN. Try again. » avec le son d'erreur.

### Mode développeur activé
- Toast app : « Developer mode enabled. Beta sessions are now available in the Shop. »
- La page Diagnostics s'ouvre (voir l'annexe).
- Environ 7 secondes plus tard, ou en fermant les réglages, l'app le remarque :
  - l'écran tremble fort, le timer se fige ;
  - toast app : « Unauthorized access to Diagnostics. »

```
Iris: They saw us...
Iris: But it worked, so check the shop and I'll see you there—
```

- Restauration (rouge) : « Restoring Iris… »
- Retour au bureau : Iris est neutre, la musique de l'app revient. Le timer file en rouge jusqu'à 00:00.

### Fin de session
- Popup :
  - Titre : **Session complete**
  - Gain : **+10 coins**
  - Ligne en italique : « Iris remembers you. »
- Dans le menu, **Iris (guide)** : « Night (beta) is in the shop now, so get it, and don't come back during the day. »

### Le shop
- **Night (beta)** — 10 pièces — « Beta. The same house, after dark. May be unstable. »
- Après l'achat : « Night (beta) is on. Your next session starts after dark. »

### Si on lance Start Focus sans Night (beta) : l'app a « effacé » la map de jour
- Popup : « This session is under maintenance due to a malfunction. We apologize for the inconvenience. Night (beta) sessions remain available (see Shop). »

---

## Session 4 — La nuit, le coffre, la montre

**Décor** : la maison la nuit, avec la musique « bg_lifeless » ralentie (version slowed).

### Ouverture
Fondu au noir. Iris est déjà collée à l'écran, de nuit (`night-approach`). Pas de présentation.
Elle ne connaît rien de cet endroit : elle sait seulement qu'un objet caché quelque part dans la map peut la libérer.

```
Iris: You did it.
Iris: This map is bigger than this room, you know, there are other places out there.
Iris: And something's hidden in one of them, something that can free me...
Iris: But I don't know what it is, because I've never been past this room.
```
- **[How do you know it's here?]**
  - `User: How do you know it's here?`
- **[What does it look like?]**
  - `User: What does it look like?`
```
Iris: I don't know, I can just feel it... like something's missing.
Iris: So go look around with the arrows and bring it back to me if you find it, and I'll slow the clock for you.
```

### Iris tient le temps
- L'écran tremble. Iris utilise son pouvoir (`night-power1`).
- **Iris (guide)** : « Okay, I've got it, so go. »
- Le timer passe en jaune et ralentit.
- Des **flèches** apparaissent sur les côtés de l'écran pour changer de pièce.

### L'autre pièce
- **Décor** : une chambre sombre avec un vieux coffre au sol, fermé par un cadenas (`chest-closed`).
- Cliquer sur le coffre ouvre le **cadenas à 4 chiffres**, intitulé « An old chest ».
- Le code est **0417**, sa date de naissance. Elle figure sur sa page dans les réglages : « Date of birth: Apr 17, 2001 », surlignée.
- Le timer reste cliquable pour ouvrir les réglages.

**La première fois qu'on entre dans la pièce**, Iris reconnaît le coffre (dialogue, sa voix seule, on voit toujours le coffre) :
```
Iris: Wait... I know that chest, it's the one from my room.
Iris: And the code... I think I know it, it's my birthday. Yes, it's my birthday.
Iris: But what's my birthday again...?
Iris: Fuck, why can't I remember?
Iris: Check the timer settings, maybe there's something in there.
```

**Iris (guide) pendant la recherche** (tant que le coffre est fermé). La réplique change selon qu'elle a déjà vu le coffre ou non :
- 00:44 : « Did you find anything? Try the arrows. » / après le coffre : « It’s my birthday, and the app knows everything about me, so tap the clock. »
- 00:30 : « There has to be something, so look in the other room. » / après le coffre : « Tap the clock, my birthday has to be in there somewhere. »
- 00:18 : « Please, hurry. »
- Quand sa prise faiblit (`night-power2`) : « It's slipping, so you have to hurry. »
- Quand le timer se bloque à 00:05 : « I can't do this much longer, so please, the chest. »

### Le coffre s'ouvre
- Le couvercle est relevé (`chest-open`). Un murmure se fait entendre.
- Popup : « You found an old watch. » (bouton **OK**)
- **Iris (guide)** : « Is that it? Bring it here, quick. »
- Recliquer sur le coffre : « Bring it to me, please. »

### Deuxième jumpscare : entity-2
- Quand le joueur revient vers le bureau avec la montre, ce n'est pas Iris qui l'attend.
- **entity-2** est là : une grande silhouette noire dans l'encadrement d'une porte, aux yeux blancs brillants.
- L'écran tremble, tout s'arrête : plus de flèches, plus de son, le timer est figé. Un murmure.

```
???: Stop, and put it back.
???: You don't know what she is, she told you a story and you just believed it.
???: She's not some girl who got lost, she's dangerous, and this is the only place that can hold her because we built it for her.
???: The timer, the desk, the resets... all of it is there to keep her in.
???: If you give her that, she walks out, and somebody will have to sit in that chair.
???: So do nothing and close the app, because if you give it to her, the mistake will be yours.
```

- Coupure au noir. Retour à Iris contre l'écran (`night-approach`).

### On donne la montre
```
Iris: What did you find? ...A watch? Is that it?
```
- **[Give her the watch.]**
  - `User: Here.`

Murmure, fondu au noir. Iris tient la montre contre elle (`night-clock-hand`).

```
Iris: ...
Iris: Oh... it works.
```

Fondu au noir. Iris tient toujours la montre, elle regarde le joueur et sourit (`night-clock-smile`).

```
Iris: It actually works...
Iris: Ha... haha... HAHAHAHA!
```

### Elle disparaît, l'app crash
- La musique se coupe, l'écran tremble, Iris s'efface lentement dans le noir.
- Le timer disparaît. Une seconde de silence.
- Popup d'erreur (son « error ») :
  - Titre : **Focus Together quit unexpectedly.**
  - Bouton : **Reopen**
- L'app « redémarre » directement sur le nouveau menu, sans popup de fin de session :
  - le titre n'est plus que **Focus Together** ;
  - il ne reste qu'un seul bouton, **Play**.

---

## Fin — Ta place

On clique sur **Play**. Pas d'écran de timer : on arrive directement dans la scène.

### Ta main
- Vue à la première personne : le joueur regarde **sa propre main**, levée devant lui, avec en arrière-plan flou le bureau d'Iris et sa tablette (`user-hand`).
- Ambiance « room ». Pas de timer à l'écran.
- Environ 4 secondes de silence.

### L'app te force à t'asseoir
- L'écran tremble.
- Toast app : « Companion out of position. Resetting… »
- Coupure au noir, silence complet pendant 2 secondes.

### Le POV
- Fondu lent : le bureau d'Iris **vu de sa chaise**, la tablette juste devant (`user-pov`). Le joueur est assis à sa place.
- La musique de l'app reprend. Le timer réapparaît à 01:00 et démarre.
- Toast app : « Welcome, new companion. Your first user is on the way. »

### Fin
- À **00:45**, l'écran se fond lentement au noir et le son s'éteint.
- Carte de fin : **Focus Together** / **The End**.
- Retour au menu, où il n'y a toujours que **Play**. Cliquer dessus rejoue la scène finale.

---

## Annexe A — Les réglages de l'app (clic sur le timer, sessions 3 et 4)

### Page « Settings »
- **Session**
  - Session length : 01:00
- **Companion**
  - Iris : Focused (lien vers la page Iris)
  - Session history (lien)
- **Account**
  - Plan : « Free + Memory+ » en session 3, « Free + Memory+ + Night (beta) » en session 4
  - Diagnostics : « Locked » en session 3 (ouvre le pavé du mot de passe), « Developer » en session 4 (ouvre directement)
- Note en bas : « Focus Together v3.2.7 » en session 3, « Focus Together v3.2.7-beta » en session 4

### Page « Iris »
- **Companion**
  - Status : Focused
  - Full name : Iris V.
  - Date of birth : Apr 17, 2001 (surligné en session 4 : code du coffre)
  - Companion since : Oct 31, 2019 (surligné en session 3 : mot de passe)
  - Restorations : 46
- **About Iris**
  - « Iris never gets tired, and she never takes a break. »

### Page « Session history »
- **You**
  - today — You · Session N · in progress
  - Pour chaque session précédente : « Restore · companion attempted contact » (à partir de la session 2), puis « You · Session N · 01:00 ». La session 1 ajoute « · X distractions », le nombre de clics du joueur.
- **Before you**
  - Mar 2026 — Restore #45 · companion attempted contact / m.okafor · stopped coming
  - May 2025 — Restore #34 · companion attempted contact / h.sato · uninstalled the app
  - Feb 2024 — Restore #23 · companion attempted contact / s.park · stopped coming
  - Nov 2021 — Restore #12 · companion attempted contact / e.brandt · stopped coming
- **The beginning**
  - Nov 1, 2019 — iris.v · converted to companion
  - Oct 31, 2019 — iris.v · Session 1 · did not end
  - Oct 31, 2019 — iris.v · Session 1 · started 7:45 pm (surligné en session 3)
  - « End of history. »

### Pavé « Diagnostics » (mot de passe)
- Texte : « Developer password required. Enter the day Iris joined the app, as MMDD. »
- Erreur : « Wrong PIN. Try again. »

### Page « Diagnostics » (après le bon code)
- **Developer mode**
  - Developer mode : On
  - Beta sessions : Night (beta) · in Shop
- **Companion source**
  - Source : User account iris.v
  - Type : Converted user
  - Use : Keeps the app running
  - Focused minutes : 3,672,904
  - Restore on contact : On
- Note en rouge : « Do not release the companion. The app needs one at all times. »

---

## Annexe B — Où modifier quoi

| Quoi | Fichier |
|---|---|
| Tous les dialogues (Iris, ???, User, choix) | `content/chapters/chapter-reboot/story/reboot.ink` |
| Session 1 : popups, clics sur Iris | `src/levels/chapter-reboot/session1.ts` |
| Sessions 2 à 5 : toasts, phrases d'Iris (guide), timings, scènes | `src/levels/chapter-reboot/session2.ts` … `session5.ts` |
| Notes d'Iris dans le menu, présentation de l'app | `src/levels/chapter-reboot/menu.ts` |
| Réglages de l'app (pages, historique, Diagnostics) | `src/levels/chapter-reboot/settingsApp.ts` |
| Rapport de fin de session | `src/levels/chapter-reboot/common.ts` (`sessionReport`) |
| Messages de blocage de Start Focus | `content/chapters/chapter-reboot/chapter.json` |
| Items du shop (noms, prix, descriptions) | `src/shop/catalog.ts` |
| Code du coffre | `content/chapters/chapter-reboot/levels/session-4/level.json` (+ `settingsApp.ts`) |
| Popup d'aide « ? » | `src/popup/pomodoroHelp.ts` |
