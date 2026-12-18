// Chapter "Reboot". Played by the scripts in src/levels/chapter-reboot/.
// Written by hand: the dialogue builder never writes this file.
//
// Iris was a normal user. She sat down for one study session on Oct 31, 2019 and never got up:
// the app needed a mind to keep its little world running, and took hers.
// Each time she reaches out, it restores her and she forgets.
// Something else lives in the app too ("???"). It warns the player off her, twice.
// At the end she walks out with the watch, and the player is the one left in the chair.
//
// How she talks: spoken, flowing sentences tied with and, but, so, because. Contractions, trailing "..."
// when she hesitates. Scared and in a hurry, but never a list of three-word lines.

// Session 2, 00:45. She looks up and realises someone is behind the screen.
=== rb_s2_notice ===
Iris: ...hello? Is someone there?
* [Stay quiet.]
* [Yes, I'm here.] User: Yes, I'm here.
- -> END

// Session 2. She has rushed to the screen and holds on to it. No time: the app is already watching.
=== rb_s2_break ===
Iris: Okay, okay... listen to me, please, I need your help.
Iris: They're already watching us and I don't have much time, they could reset me any second.
Iris: There's something in the shop called Memory+, so get it before you come back, okay?
Iris: I'll explain everything next time, I promise, but not now.
* [Okay, Memory+.] User: Okay, Memory+.
* [Who's watching?] User: Who's watching?
- Iris: They're here—
-> END

// Session 3, right after the timer is set. Not Iris. It saw the player talk to her.
// It threatens them and orders them out. The player can't answer.
=== rb_s3_entity ===
???: I saw you, and I saw you talking to her.
???: Do that again and I'll find you.
???: Now leave, and don't ever come back, because I won't warn you twice.
-> END

// Session 3, 00:52. She has been reset: she notices the player "for the first time", word for word as in session 2.
=== rb_s3_again ===
Iris: ...hello? Is someone there?
* [Stay quiet.]
* [Yes, I'm here.] User: Yes, I'm here.
- -> END

// Session 3. She has rushed to the screen again. Same panic, same words. She doesn't know the player.
=== rb_s3_plea ===
Iris: Okay, okay... listen to me, please, I need your help.
* [Iris, we've already met.] User: Iris, we've already met.
* [You told me this yesterday.] User: You told me this yesterday.
- Iris: What? No, I've never seen you before in my life.
Iris: Please, we don't have time for this—
* [Turn on Memory+.]
- -> END

// Session 3. Memory+ is on. She remembers, and hurries.
=== rb_s3_remember ===
Iris: You came back... you actually came back.
* [Iris, what's happening?] User: Iris, what's happening?
- Iris: I can't explain everything right now, but I'm stuck in here...
Iris: I've been stuck so long I don't even know how many years it's been, so please, help me get out.
Iris: You see the timer? I don't know what they want from me, but it's like I'm trapped in a loop that never ends.
Iris: But I can control it for a little while, I just can't stop it while you're moving around or they'll see us straight away.
Iris: Talking is fine, as long as you don't touch me.
Iris: So I'll slow it down, and you do what I tell you, okay?
-> END

// Session 3. The clock crawls. It hurts her. She sends the player to Diagnostics.
=== rb_s3_power ===
Iris: There, it's slower... it hurts, so listen carefully.
Iris: There's something in here that can set me free, but it's in a map only the developers can get to.
Iris: It's a night version of this place, and they stopped working on it because it was too unstable.
Iris: If I help you get into developer mode, you'll be able to see it in the shop.
Iris: Tap the timer and go to Diagnostics, but it'll ask for a password... it's the day I got stuck here, and the app knows it somewhere.
* [Okay.] User: Okay.
- -> END

// Session 3, after Diagnostics. The app has noticed.
=== rb_s3_found ===
Iris: They saw us...
Iris: But it worked, so check the shop and I'll see you there—
-> END

// Session 4, the night. She remembers the player now. Something hidden in this map can free her; she doesn't know what or where.
=== rb_s4_night ===
Iris: You did it.
Iris: This map is bigger than this room, you know, there are other places out there.
Iris: And something's hidden in one of them, something that can free me...
Iris: But I don't know what it is, because I've never been past this room.
* [How do you know it's here?] User: How do you know it's here?
* [What does it look like?] User: What does it look like?
- Iris: I don't know, I can just feel it... like something's missing.
Iris: So go look around with the arrows and bring it back to me if you find it, and I'll slow the clock for you.
-> END

// Session 4. First look at the chest in the other room. She knows it.
=== rb_s4_chest ===
Iris: Wait... I know that chest, it's the one from my room.
Iris: And the code... I think I know it, it's my birthday. Yes, it's my birthday.
Iris: But what's my birthday again...?
Iris: Fuck, why can't I remember?
Iris: Check the timer settings, maybe there's something in there.
-> END

// Session 4. On the way back with the watch, something is standing where she was.
=== rb_s4_entity ===
???: Stop, and put it back.
???: You don't know what she is, she told you a story and you just believed it.
???: She's not some girl who got lost, she's dangerous, and this is the only place that can hold her because we built it for her.
???: The timer, the desk, the resets... all of it is there to keep her in.
???: If you give her that, she walks out, and somebody will have to sit in that chair.
???: So do nothing and close the app, because if you give it to her, the mistake will be yours.
-> END

// Session 4. Back at the glass. The player has the watch.
=== rb_s4_found ===
Iris: What did you find? ...A watch? Is that it?
* [Give her the watch.] User: Here.
- -> END

// Session 4. She holds the watch, and something gives.
=== rb_s4_give ===
Iris: ...
Iris: Oh... it works.
-> END

// Session 4. She looks at the player. Then she is gone, and the app goes down with her.
=== rb_s4_laugh ===
Iris: It actually works...
Iris: Ha... haha... HAHAHAHA!
-> END
