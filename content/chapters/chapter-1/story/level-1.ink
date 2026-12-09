=== ch1_level1_work ===
User: I wonder what she's working on.
-> END

=== ch1_level1_study ===
User: She looks so focused.
User: I should follow her example.
User: One minute. I can give it that.
-> END

=== ch1_level1_caught ===
Iris: Who are you?
* [Say nothing.]
    Iris: Hey. I'm talking to you.
* [You can see me?] User: You can see me?
    Iris: Yes. Stop looking so shocked.
* [I'm just here to study.] User: I'm just here to study.
    Iris: Study. In my room.
- Iris: How long have you been standing there?
* (honest) [Since the start. Sorry.] User: Since the start. Sorry.
    Iris: The whole time. Great.
* (lie) [I just got here.] User: I just got here.
    Iris: You're a bad liar.
* [You looked so focused.] User: You looked so focused. I didn't want to break that.
    Iris: You broke it anyway.
- Iris: I don't know you.
* [I won't bother you.] User: I won't bother you. I only wanted one quiet minute.
    Iris: Then find your own room for it.
* [Can I stay? I'll be quiet.] User: Can I stay? I won't make a sound.
    Iris: No.
* [You're actually talking to me.] User: You're actually talking to me.
    Iris: And already regretting it.
- { lie:
    Iris: And stop pretending you just got here.
  }
{ honest:
    Iris: You were honest. That's the only thing you got right.
  }
Iris: Don't stand there and stare.
Iris: GET OUT. # event: level1_kick
-> END
