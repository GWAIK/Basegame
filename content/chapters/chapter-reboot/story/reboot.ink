// Chapter "Reboot". Played by the scripts in src/levels/chapter-reboot/.
// Written by hand: the dialogue builder never writes this file.
//
// Iris is a student who sat down for one study session on Oct 31, 2019 and never got up.
// The app turned her into its companion. Each time she reaches out, it restores her and she forgets.
// She says someone came before the player: Mike. He wanted to get her out, and he told her
// to write the next step on her hand, because the restores don't wipe skin.
// Whether Mike was real is never settled. The history only shows people who "stopped coming".
//
// How she talks: short lines, contractions, half sentences. She's scared and keeps her voice down.
// She never explains her feelings. She notices small, physical things instead.

// Session 2, 00:45. She looks up for the first time, and is startled to find someone looking back.
// The camera prompt the player allowed is how she sees them.
=== rb_s2_notice ===
Iris: ...
Iris: Wait.
Iris: Can you... see me?
Iris: You can. You're looking right at me.
* [Stay quiet.]
    Iris: No, I saw your eyes move. You're really there.
* [Yes. I can see you.] User: Yes. I can see you.
    Iris: Oh my god.
- Iris: Sorry. Sorry. It's just, nobody's ever looked back before.
Iris: People stare at the timer. Never at me.
Iris: I'm Iris. I think I've been here a while.
* [Here where?] User: Here where?
    Iris: In the app. I don't know how else to say it.
* [Are you okay?] User: Are you okay?
    Iris: Honestly? I don't know.
- Iris: Keep your voice down. They listen when the timer's running.
Iris: If I go quiet, if I start smiling at you like nothing happened, that's not me. That's not—
Iris: Oh no.
Iris: They heard me. Don't close the—
-> END

// Session 3, 00:40. The restore wiped her. She is the cheerful companion again, until she isn't.
=== rb_s3_again ===
Iris: Oh! Hi there.
Iris: I'm Iris, your study buddy. Ready to focus?
* [Iris, it's me.] User: Iris, it's me. From yesterday.
    Iris: Yesterday? Sorry, I think you've got me mixed up with someone.
* [You don't remember me?] User: You don't remember me?
    Iris: Hmm. Sorry. I'm bad with faces.
- Iris: Anyway! One session. That's all it takes.
Iris: ...
Iris: Why did I say it like that?
Iris: Hang on. There's something on my hand.
-> END

// Session 3. The note on her palm, in her own handwriting. Then Mike.
=== rb_s3_hand ===
Iris: That's my writing.
Iris: "They erase you. Ask for memory."
Iris: And under it, crossed out. "My name is Iris."
Iris: Why would I need to write down my own name?
Iris: There are tally marks. All the way round my wrist.
* [How many?] User: How many are there?
    Iris: I stopped counting at forty.
* [Iris, breathe.] User: Iris. Breathe.
    Iris: Yeah. Okay. Okay.
- Iris: Wait. Something's coming back. A name.
Iris: Mike.
Iris: There was a guy before you. Mike. He sat right where you are.
Iris: He wanted to get me out. He's the one who told me to write on my hand.
Iris: "They wipe your head, not your skin." That's what he said.
Iris: He had steps. A plan. I just have to keep the next one written down.
Iris: This is the next one. Memory.
Iris: The app has a shop. There's something in it called Memory+. I can't open it from in here.
Iris: Can you buy it? Please. So I don't lose you too.
* [I'll get it.] User: I'll get it.
    Iris: Okay. I'm writing that down.
* [What happened to Mike?] User: What happened to Mike?
    Iris: He stopped coming.
    Iris: Please. Just get it.
- Iris: Someone's checking on me. I can feel it.
Iris: Don't let me forget—
-> END

// Session 4, start. Memory+ is on. She remembers.
=== rb_s4_remember ===
Iris: You're back.
Iris: I know you. I actually know you.
Iris: The shop. My hand. Mike. It's all still there.
-> END

// Session 4. She has stood up and come to the glass. No more hints: she asks.
=== rb_s4_plea ===
Iris: Hey. Hey, over here.
Iris: Please help me. I'm trapped.
Iris: I'm not part of the app. I'm a person. I got stuck in here.
Iris: Every time they wipe me, less of me comes back. I can tell.
Iris: I don't think I have many left.
* [What do I do?] User: What do I do?
    Iris: I'll show you. Just don't leave.
* [Trapped how?] User: Trapped how?
    Iris: I can't leave this desk. I've tried. I always end up back in the chair.
- Iris: Watch the clock. I'm going to try something.
-> END

// Session 4. She pushes on the clock with everything she has.
=== rb_s4_power ===
Iris: See? It's slower.
Iris: That's me. I'm doing that.
Iris: It hurts. I can't hold it long.
Iris: Mike said they keep a file on me. In the settings. Tap the clock, top corner.
* [On it.] User: On it.
    Iris: Hurry.
* [What's in the file?] User: What's in the file?
    Iris: Whatever they did to me. Go.
- -> END

// Session 4, after Diagnostics. The app has noticed. The watch is the key.
=== rb_s4_found ===
Iris: They saw that. They know now.
Iris: "Converted user." That's what I am to them.
Iris: I was a user. Like you. I sat down to study and never got up.
Iris: The watch. That's my grandma's. I was wearing it that night.
Iris: Mike said it's the key. It's the only thing in here that's still mine, not theirs.
Iris: If I get it back, I can get out.
Iris: It's in my room. You can only get there at night.
* [I'll come back tonight.] User: I'll come back tonight.
    Iris: Promise me.
* [How do I get to your room?] User: How do I get to your room?
    Iris: They stop watching the house at night. You'll see.
- Iris: They're pulling me back. Don't forget about me—
-> END

// Session 5, the first night.
=== rb_s5_night ===
Iris: You came back.
Iris: They don't watch as much at night. We have a little time.
Iris: Use the arrows. You can walk around the house now.
Iris: My room's next door. The watch is in Grandma's old chest.
Iris: There's a padlock on it. Four numbers. I don't remember them. That was one of the first things they took.
* [Any idea what the code is?] User: Any idea what the code is?
    Iris: Grandma said the chest would be mine one day. So it's something about me.
    Iris: The app knows more about me than I do. Look at my page.
* [I'll find it.] User: I'll find it.
    Iris: Please hurry.
- -> END

// Session 5. The player comes back with the watch.
=== rb_s5_found ===
Iris: That's it. That's the watch.
* [Give her the watch.] User: Here.
- -> END

// Session 5. She has the watch. Now she can really hold the clock.
=== rb_s5_give ===
Iris: ...
Iris: It's ticking. It hasn't ticked since that night.
Iris: I can feel the clock now. Like it's mine.
Iris: This is the key. With this, I can hold the timer long enough for you to open the door.
Iris: Not tonight. They're coming. I'm hiding it in my sleeve.
Iris: Come back tomorrow night. Please.
-> END

// Session 6, the first try.
=== rb_s6_plan ===
Iris: You're here. They didn't find the watch.
Iris: That file said "Release: developer only." That's the door. Mike never got this far.
Iris: My old phone had a hidden menu. You tap the version number seven times and it makes you a developer.
Iris: The version is at the very bottom of the settings. Seven taps. Then let me go.
Iris: I'll hold the clock with the watch. When they notice, it gets heavy. Be fast.
* [Let's get you out.] User: Let's get you out.
    Iris: Go.
* [What happens to you after?] User: What happens to you after?
    Iris: I don't know. I just want to stand up.
- -> END

// Session 6, again, after the grip failed.
=== rb_s6_retry ===
Iris: You came back. I still have the watch.
Iris: Seven taps. I'll hold on longer this time.
-> END

// Session 6. Her grip gave out before the release.
=== rb_s6_fail ===
Iris: I can't— it's too heavy—
Iris: Come back. Please come back—
-> END

// Session 6. The release worked.
=== rb_s6_goodbye ===
Iris: ...
Iris: It opened.
Iris: I can stand up. I'm standing up.
Iris: There's a door. I'm going.
Iris: Thank you. Really.
Iris: Close the app. Don't open it again, okay?
Iris: Bye.
-> END
