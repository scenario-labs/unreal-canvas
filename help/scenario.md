# Scenario

> when: signing in to Scenario, picking a Scenario model, using the Scenario library, sending cards to Scenario, or Scenario credits

Scenario's models come with Unreal Canvas. The Scenario extension adds the Scenario panel (team and project, library, credits, *Send to Scenario*) and tools for agents.

## Sign in

- **Models**: in Settings ▸ Providers, *Add provider ▸ Scenario*, then sign in with the Scenario account. Unreal Canvas keeps the sign-in in the system's credential store and renews it.
- **Scenario panel**: in Settings ▸ Providers, press *Sign in* on *Scenario panel* (under *Other connections*). The panel then reads the user's teams, credits and library with it. Sending cards to Scenario and searching by text need the panel's own sign-in: press *Sign in* in the panel and enter the code on the Scenario page that opens.

## Models

In the Model menu of the toolshelf or of a generator card, *Browse models…* lists Scenario's catalog live, by kind (images, video, 3D, audio, rigging). One pick adds a model to the Model menu, and it runs on the Scenario sign-in.

The user picks their Scenario team and project at the top of the Scenario panel. The panel's library and *Send to Scenario* use that pick. A model run does not yet: it spends the credits of the user's default Scenario team and lands in its default project.

## Library

The panel lists the assets of the team and project picked at its top. Search them, filter them by kind, and select them; *Add to canvas* brings them in as cards. *Send to Scenario* (a card's right-click menu, a selection, the Viewer, or *Send selection to Scenario* in the panel) uploads card results to the Scenario library.

## Credits

The panel shows the credits left this period. Press them to open Scenario's plans page.
