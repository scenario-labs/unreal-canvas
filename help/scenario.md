# Scenario

> when: signing in to Scenario, picking a Scenario model, using the Scenario library, sending cards to Scenario, or Scenario credits

The Scenario extension brings Scenario's models and the user's Scenario library into Unreal Canvas.

## Sign in

- **Models**: in Settings ▸ Model providers, press *Sign in* on *Scenario account*. Unreal Canvas keeps the sign-in in the system's credential store and renews it. A sign-in added while the app runs needs a restart first.
- **Scenario panel**: open it from the left rail. From Unreal Canvas 1.3.0 it reads the user's teams, credits and library with the sign-in above. Sending cards to Scenario and searching by text need the panel's own sign-in: press *Sign in* and enter the code on the Scenario page that opens. Before 1.3.0 the panel signs in on its own for everything.

## Models

Every public Scenario model: in the Model menu of the toolshelf or of a generator card, *Browse models…* lists Scenario's catalog live, by kind (images, video, 3D, audio, rigging). One pick adds a model to the Model menu, and it runs on the Scenario sign-in. Unreal Canvas's own pre-added Scenario models use a Scenario API key instead.

The user picks their Scenario team and project at the top of the Scenario panel. Sending that pick with each run needs a change in Unreal Canvas: until then a run spends the credits of the user's default Scenario team and lands in its default project.

## Library

The panel's Library tab lists the assets of the team and project chosen in its ⋯ menu. Search them, filter them by kind, and select them; *Add to canvas* brings them in as cards. *Send to Scenario* (a card's right-click menu, a selection, the Viewer, or *Send selection to Scenario* in the panel) uploads card results to the Scenario library.

## Credits

The panel shows the credits left this period. Press them to open Scenario's plans page.
