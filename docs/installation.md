---
title: Installation
nav_order: 2
---

# Installation

Download GB2SNES Studio from [itch.io](https://portabledev.itch.io/gbsnes-studio) or the
[GitHub Releases page](https://github.com/alekmaul/gbsnes-studio/releases). Everything needed
to build a ROM comes with the application: there is nothing else to install.

## Requirements

| System | Requirement |
| --- | --- |
| Windows | 64 bit (x64) |
| Linux | 64 bit (x86_64) |
| macOS | A Mac with Apple Silicon, running macOS 26 or later |

## Windows

Two versions are available:

- **Setup** - run `GB2SNES Studio-<version> Setup.exe` and wait a few seconds while it installs.
  The application is installed in `%LocalAppData%\gb2snes_studio` and starts by itself.
- **Zip** - unzip it wherever you like, then double click `gb2snes-studio.exe`.

## macOS

Unzip the downloaded file, move **GB2SNES Studio.app** to your _Applications_ folder and double
click it.

The application isn't signed with an Apple developer certificate, so macOS refuses to open it
the first time. Open _System Settings > Privacy & Security_ and choose **Open Anyway**.

{: .important }
> The tools which build the ROM need **Apple Silicon and macOS 26** or later. The application
> itself runs through Rosetta 2. Building a game on an Intel Mac isn't supported.

## Debian / Ubuntu Linux

Download the `.deb` package, then install and start it:

```
sudo apt install ./gb2snes-studio_<version>_amd64.deb
gb2snes-studio
```

## Fedora / RPM based Linux

Download the `.rpm` package, then install and start it:

```
sudo yum install libXScrnSaver make lsb
sudo rpm --ignoreos -i gb2snes-studio-<version>.x86_64.rpm
gb2snes-studio
```

## Building from source

With [Node.js](https://nodejs.org/) 16 and [Yarn](https://yarnpkg.com/):

```
yarn
npm start
```

`yarn make:win`, `yarn make:mac` or `yarn make:linux` packages the application for the system
it runs on.

## Troubleshooting

If on Linux you see graphical glitches, or GB2SNES Studio fails to start, try running it with:

```
gb2snes-studio --disable-gpu-sandbox
```
