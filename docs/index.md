# Magpie

Magpie is a mobile app that copies subscriptions, playlists, and other saved lists between two accounts you control on the same platform.
It works with:

- YouTube: subscriptions and playlists.
- GitHub: stars, star lists, starred gists, and the people you follow.
- Bluesky: follows, blocks, mutes, lists, and saved feeds.

## How Magpie uses Google and YouTube

Sign in with Google to let Magpie read your YouTube subscriptions and playlists through the YouTube Data API. Choose the channels and playlists you want to copy, then sign in to your new Google account and confirm the move.

Magpie subscribes to the selected channels and creates copies of the selected playlists in your new account. It adds links to existing YouTube videos and leaves your old account unchanged. It does not download, generate, or edit videos or images. Magpie does not use Google data for AI training or content generation.

Read the [privacy policy](https://dodotechhub.dev/magpie/privacy-policy) to learn what Magpie saves on your phone and how to remove access.

## Get the app

Magpie is for Android 7.0 and newer.
This is an early test version.

### Sideloading

1. Open the [latest Magpie release](https://github.com/Dodo-Tech-Hub/magpie/releases/latest) on your phone.
2. Download the `magpie-<version>.apk` file.
3. Open the file. If Android asks, allow your browser to install apps.

Every Magpie release is signed with the same certificate. Its SHA-256 fingerprint is:

`16:5B:CF:BC:B1:A4:F1:4C:0A:A3:E2:A6:C0:78:CA:B4:19:B5:D2:2D:B5:E4:60:6E:EA:F5:06:D0:9A:71:CE:FF`

### Stores

Work in progress.

## Choose a language

Starting with Magpie 0.4.0, choose **Auto** or one of eight languages. You can change your choice later in **Settings** under **Language**, even during a move.

**Auto** follows the language your phone uses for Magpie. To use a different language without changing your phone settings, choose English (UK), Vietnamese, Spanish, French, Brazilian Portuguese, Hindi, Traditional Chinese or Arabic in Magpie. In Arabic, the layout reads from right to left.

## How it works

| 1. Choose | 2. Old account | 3. Pick | 4. New account | 5. Move |
|:-:|:-:|:-:|:-:|:-:|
| <img src="https://dodotechhub.dev/magpie/assets/step-1-home.webp" width="160" alt="Home screen with YouTube and GitHub cards"> | <img src="https://dodotechhub.dev/magpie/assets/step-2-old-account.webp" width="160" alt="Sign in to your old account"> | <img src="https://dodotechhub.dev/magpie/assets/step-3-pick.webp" width="160" alt="List of channels with all picked"> | <img src="https://dodotechhub.dev/magpie/assets/step-4-new-account.webp" width="160" alt="Sign in to your new account"> | <img src="https://dodotechhub.dev/magpie/assets/step-5-moving.webp" width="160" alt="Move in progress with the daily limit reached"> |

If the platform asks Magpie to wait, the move pauses. Open Magpie later and tap Continue.


## Limits

Each platform limits how fast an app can work, so a large move can take more than one day.
Items that already moved stay moved, and no item moves twice.

- [YouTube limits](https://dodotechhub.dev/magpie/limits/youtube)
- [GitHub limits](https://dodotechhub.dev/magpie/limits/github)
- [Bluesky limits](https://dodotechhub.dev/magpie/limits/bluesky)

## Privacy and terms

Your lists and your sign-in stay on your phone.
Read the [privacy policy](https://dodotechhub.dev/magpie/privacy-policy) and [terms of service](https://dodotechhub.dev/magpie/terms-of-service).

## Help

Found a problem or have a question? [Open an issue](https://github.com/Dodo-Tech-Hub/magpie/issues).

Magpie is not made by or linked with YouTube, Google, GitHub, or Bluesky. YouTube is a trademark of Google LLC. GitHub is a trademark of GitHub, Inc. Bluesky and the butterfly logo belong to Bluesky Social PBC.
