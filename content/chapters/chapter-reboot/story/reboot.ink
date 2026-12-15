// Chapter "Reboot". Played by the scripts in src/levels/chapter-reboot/.
// Written by hand: the dialogue builder never writes this file.
//
// Iris is a student who sat down for one study session on Oct 31, 2019 and never got up.
// The app turned her into its companion. Each time she reaches out, it restores her and she forgets.
// She is sincere from the first line to the last. The app is the only thing working against the player.

// Session 2, 00:45. She looks up for the first time.
=== rb_s2_notice ===
Iris: ...
Iris: Hello?
Iris: Is somebody there? Behind the glass?
* [Stay quiet.]
    Iris: Please. I can see the light change when someone sits down. I won't be strange, I promise.
* [Yes. I'm here.] User: Yes. I'm here.
    Iris: Oh. Oh thank god. I've been talking to the glass for so long.
- Iris: I'm Iris. I'm a student. I only sat down to study for one session.
Iris: But my tea is cold. There's dust on my pen. And I can't stand up.
Iris: What's the date? Please. Just tell me the date.
* [It's December.] User: It's December.
    Iris: No. No, it's October. The thirty-first. My exam is tomorrow, I—
* [Why does it matter?] User: Why does it matter?
    Iris: Because the light outside never moves. It's been the same afternoon for so long.
- Iris: Something is wrong with me. I think something is listening right now.
Iris: Please, if they take me away, don't let them—
-> END

// Session 3, 00:40. The restore wiped her. She starts over, word for word.
=== rb_s3_again ===
Iris: ...
Iris: Hello?
Iris: Is somebody there? Behind the glass?
* [Iris, it's me.] User: Iris, it's me. From yesterday.
    Iris: Yesterday? I'm sorry. Have we met?
* [You don't remember me?] User: You don't remember me?
    Iris: Should I? I'm sorry. I'm so sorry.
- Iris: I'm Iris. I only sat down to study for one session.
Iris: ...
Iris: Why do I feel like I've said that before?
Iris: Wait. There's something written on my hand.
-> END

// Session 3. The note on her palm, in her own handwriting.
=== rb_s3_hand ===
Iris: That's my handwriting.
Iris: "They erase you. Ask for memory."
Iris: I don't remember writing this. There are more lines under it. Crossed out. Different pens.
Iris: How many times have I said hello to you?
* [This is the second time.] User: This is the second time.
    Iris: Only the second time for you.
* [Every time I come back.] User: Every time I come back.
    Iris: Oh no. Oh no, no.
- Iris: I've been leaving myself notes, and something keeps washing them off.
Iris: There's one more line. Smaller. Pressed in hard.
Iris: "The app has a shop. Memory+. Ask whoever is on the other side."
Iris: That's you. I think I've been trying to ask you for a long time.
Iris: Please. Buy Memory+ for me. I can't reach the shop. Only you can.
* [I'll buy it.] User: I'll buy it. I promise.
    Iris: Thank you. I'm writing it down: you promised.
* [What does it do?] User: What does it do?
    Iris: I think it lets me keep you. Keep today. I don't want to meet you for the first time again.
- Iris: Someone's checking on me. I can feel it, like a cold hand on my neck.
Iris: Don't let me forget you—
-> END

// Session 4, start. Memory+ is on. She remembers.
=== rb_s4_remember ===
Iris: You came back.
Iris: And I remember you. The date. My hand. All of it.
Iris: It worked. It really worked.
-> END

// Session 4. She has stood up and come to the glass. She begs.
=== rb_s4_plea ===
Iris: Sorry. I had to stand up. My legs forgot how.
Iris: Please. Please don't close the app. Not yet.
Iris: I'm not part of it. I'm not a feature. I'm a person. I had a room, and a grandma, and a birthday.
Iris: Every time they restore me, a little more of me is gone. I can feel the holes.
Iris: You're the only one who has ever looked back at me.
Iris: Help me. Please. I'm begging you. I don't have anyone else.
* [I'll help you.] User: I'll help you. Tell me what to do.
    Iris: Thank you. Okay. Okay.
* [What can I even do?] User: What can I even do from here?
    Iris: You can touch the app. I can't. I'll buy you time.
- Iris: Watch the clock.
-> END

// Session 4. She pushes on the clock with everything she has.
=== rb_s4_power ===
Iris: See? It's slower. That's me. I'm holding it back.
Iris: It hurts. Like holding a door shut in the wind. I can't do it for long.
Iris: They keep a file on me. In the settings, behind the clock, up in the corner.
Iris: Please find out what they did to me. And how to get me out.
* [I'll find it.] User: I'll find it. Hold on.
    Iris: I'm holding.
* [What if they notice?] User: What if they notice?
    Iris: They will. So be quick.
- -> END

// Session 4, after Diagnostics. The app has noticed.
=== rb_s4_found ===
Iris: They saw. They know you opened it.
Iris: "Converted user." I sat down to study, and they kept me.
Iris: "Personal item: wristwatch." That's Grandma's watch. I was wearing it that night.
Iris: It stopped at 7:45. The minute I sat down. I heard it stop.
Iris: It's still mine. It's from before. With it, I think I could really hold the clock.
Iris: It's in my room. You can only see my room at night.
* [I'll come at night.] User: I'll come back at night.
    Iris: Thank you. Thank you.
* [How do I get there?] User: How do I get to your room?
    Iris: At night the walls get thin. You'll be able to look around.
- Iris: They're pulling me back. I'll remember you this time. I'll remember—
-> END

// Session 5, the first night.
=== rb_s5_night ===
Iris: You came. You really came back.
Iris: It's night. They check on me less at night. This might be our only chance.
Iris: Please. I can't do this without you.
Iris: Can you see the arrows? You can look around the house now.
Iris: My room is right there. The watch is in Grandma's jewelry box, on my dresser.
Iris: It has a lock. Four numbers. Grandma set it.
Iris: I can't remember the code. That was one of the first things they took.
* [Any idea what it could be?] User: Any idea what it could be?
    Iris: Something about me. Grandma always said the box was mine.
    Iris: They wrote everything about me in that app. Maybe it's in there.
* [I'll figure it out.] User: I'll figure it out.
    Iris: I know you will.
- -> END

// Session 5. The player comes back with the watch.
=== rb_s5_found ===
Iris: You found it. You actually found it.
* [Give her the watch.] User: Here. It's yours.
- -> END

// Session 5. She has the watch in her hand.
=== rb_s5_give ===
Iris: It's warm. It's still warm.
Iris: Oh. I can feel the clock. Like holding it with my whole hand instead of my fingernails.
Iris: I can hold it now. Not forever. But long enough.
Iris: Next time, we get me out. I know where to start.
Iris: They're coming. I'll hide it in my sleeve. Come back tomorrow night. Please.
-> END

// Session 6, the first try.
=== rb_s6_plan ===
Iris: You're here. I kept the watch. They didn't find it.
Iris: The file said "Release: developer only."
Iris: My old phone had a secret menu. You tapped the version number seven times and it said "You are now a developer."
Iris: The version is at the bottom of the settings. Tap it seven times. Then let me go.
Iris: I'll hold the clock with the watch, as long as I can. When they notice, it'll get hard.
* [Let's get you out.] User: Let's get you out.
    Iris: Okay. Okay. Go.
* [What happens to you after?] User: What happens to you after?
    Iris: I don't know. I get to stand up. That's enough.
- -> END

// Session 6, again, after the grip failed.
=== rb_s6_retry ===
Iris: You came back. I still remember. I still have the watch.
Iris: The version number. Seven taps. I'll hold on longer this time.
-> END

// Session 6. Her grip gave out before the release.
=== rb_s6_fail ===
Iris: I can't hold it— they're pulling—
Iris: Come back. Please. I'll remember. I'll keep the watch—
-> END

// Session 6. The release worked.
=== rb_s6_goodbye ===
Iris: ...
Iris: It's open. There's a hallway. There's a window, a real one.
Iris: It's raining out there. I'd forgotten rain.
Iris: Thank you for coming back. Every time. Even when I didn't know your face.
Iris: Take a break, okay? A real one. Stand up. Drink something warm.
Iris: Goodbye.
-> END
