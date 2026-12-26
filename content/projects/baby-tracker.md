---
title: Baby Tracker
description: A native iPhone app two caregivers can share for feeds, sleep and diapers, with no account, no server and no cloud.
technologies:
  - Swift
  - SwiftUI
  - Core Data
  - Network framework
  - Bonjour
  - Keychain
role: iOS Development
timeframe: September 2026
architecture: Local-first, phone to phone
world: moon
preview: /content/media/baby-tracker-preview.png
projectLink: https://github.com/drsullivan13/baby-tracker-native
---

Two people need the same log, and it's about as private as data gets. So this app keeps everything on the two phones and nowhere else. The screens here show made-up data.

## Logging with one hand

Feed, diaper and sleep sit at the top of the first screen. There are timers for nursing and sleep, custom trackers for anything else, and entries you can backdate or undo. History shows 7 and 30 day averages that leave out the unfinished day, so the numbers don't dip every morning.

## Sharing without a server

You pair two phones by scanning a QR code and comparing a confirmation code on both. After that they find each other over local Wi-Fi and swap changes through an encrypted connection. Either phone can log offline, and the histories merge the next time both apps are open nearby. If the two disagree, the conflict is kept for you to settle.

## The trade-off

With no backend there's no cloud restore and no syncing from across town. The privacy notes in the repo say so plainly, along with what the app can't control, such as the phone's own backup settings.
