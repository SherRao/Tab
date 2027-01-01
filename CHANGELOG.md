# Changelog

## [0.24.3](https://github.com/SherRao/Tab/compare/v0.24.2...v0.24.3) (2027-01-01)


### Code Refactoring

* **contract:** use the published contract package ([#465](https://github.com/SherRao/Tab/issues/465)) ([6254edd](https://github.com/SherRao/Tab/commit/6254eddf8bfafc8344ceedf904262b54b67933f7))


### Miscellaneous Chores

* **deps:** bump oxfmt from 0.84.0 to 0.85.0 ([#469](https://github.com/SherRao/Tab/issues/469)) ([be285f8](https://github.com/SherRao/Tab/commit/be285f82f9cebb12a7f993435f8c92c9d38f2736))
* **deps:** bump oxlint from 1.99.0 to 1.100.0 ([#468](https://github.com/SherRao/Tab/issues/468)) ([57ac41e](https://github.com/SherRao/Tab/commit/57ac41e9e192f5931cfd244045e1226533ef9e93))
* **deps:** bump semver from 6.3.1 to 6.3.2 in the npm_and_yarn group across 1 directory ([#467](https://github.com/SherRao/Tab/issues/467)) ([d0e3b6e](https://github.com/SherRao/Tab/commit/d0e3b6ef0c62c8c46fe8564a82d966719ecc083d))

## [0.24.2](https://github.com/SherRao/Tab/compare/v0.24.1...v0.24.2) (2026-12-30)


### Miscellaneous Chores

* **deps:** bump postgres from 4.3.0 to 4.4.0 ([#463](https://github.com/SherRao/Tab/issues/463)) ([0300736](https://github.com/SherRao/Tab/commit/030073669cdeaa4001890a63294abe6aa28f7b38))

## [0.24.1](https://github.com/SherRao/Tab/compare/v0.24.0...v0.24.1) (2026-12-30)


### Documentation

* **content:** tighten landing, page title, and privacy copy ([#461](https://github.com/SherRao/Tab/issues/461)) ([82ac611](https://github.com/SherRao/Tab/commit/82ac611c6b37119e615a02be23656306c8ec411b))

## [0.24.0](https://github.com/SherRao/Tab/compare/v0.23.1...v0.24.0) (2026-12-29)


### Features

* **dashboard:** add a personal dashboard across your tabs ([#459](https://github.com/SherRao/Tab/issues/459)) ([c861302](https://github.com/SherRao/Tab/commit/c861302a191dec6733120b378d4221c135bc8e23))


### Bug Fixes

* **layout:** send the header's tab mark to the landing page ([#458](https://github.com/SherRao/Tab/issues/458)) ([8d53667](https://github.com/SherRao/Tab/commit/8d536670cc5c7571aa81d5e1e906ea39219a25dc))

## [0.23.1](https://github.com/SherRao/Tab/compare/v0.23.0...v0.23.1) (2026-12-29)


### Styles

* **account:** move the picture picker into the profile card ([#456](https://github.com/SherRao/Tab/issues/456)) ([3bc4469](https://github.com/SherRao/Tab/commit/3bc4469c77e336f9fdb154b49736657f6ac68796))

## [0.23.0](https://github.com/SherRao/Tab/compare/v0.22.0...v0.23.0) (2026-12-29)


### Features

* **account:** let people delete their account ([#447](https://github.com/SherRao/Tab/issues/447)) ([c03ea76](https://github.com/SherRao/Tab/commit/c03ea7645ad8a042d2dc662df589904384e66226))
* **account:** upload a profile picture ([#454](https://github.com/SherRao/Tab/issues/454)) ([6f60bc5](https://github.com/SherRao/Tab/commit/6f60bc53e0af4d7d6510f87c269d787f1a5a97bc))
* **event:** regenerate a tab's share link ([#452](https://github.com/SherRao/Tab/issues/452)) ([131d1d3](https://github.com/SherRao/Tab/commit/131d1d371a8778296a713643d7a2838115b86e30))


### Bug Fixes

* **event:** don't promise invitees changes on a settled tab ([#445](https://github.com/SherRao/Tab/issues/445)) ([3d48b19](https://github.com/SherRao/Tab/commit/3d48b194c5447308a04d6d3335dd758a21a68a9f))


### Documentation

* **agents:** require before and after screenshots for visual PRs ([#451](https://github.com/SherRao/Tab/issues/451)) ([385d1f0](https://github.com/SherRao/Tab/commit/385d1f08531587edb3701126eb69c061065d9722))
* **openspec:** archive delete-account ([#453](https://github.com/SherRao/Tab/issues/453)) ([73fa340](https://github.com/SherRao/Tab/commit/73fa3407fda0cccbafd55aa4b637fc01b90456f9))
* **openspec:** archive mark-tab-settled ([#450](https://github.com/SherRao/Tab/issues/450)) ([6778807](https://github.com/SherRao/Tab/commit/67788072e56575a77b5d521987fd19585c487f67))
* **openspec:** archive upload-profile-picture ([#455](https://github.com/SherRao/Tab/issues/455)) ([d184381](https://github.com/SherRao/Tab/commit/d184381e9bf6d26ba78097fdda5b5158f91d7d8a))


### Miscellaneous Chores

* **agents:** add ship-change skill ([#446](https://github.com/SherRao/Tab/issues/446)) ([1b2661c](https://github.com/SherRao/Tab/commit/1b2661c0b566c1cbce1a4fe9f09736a0812f7733))


### Continuous Integration

* **release:** run the release note status on pull_request ([#448](https://github.com/SherRao/Tab/issues/448)) ([532ed9a](https://github.com/SherRao/Tab/commit/532ed9a6f01cdbc18c8b6d31c852e75076e98d41))

## [0.22.0](https://github.com/SherRao/Tab/compare/v0.21.1...v0.22.0) (2026-12-29)


### Features

* **event:** mark tabs as settled, by hand or automatically ([#444](https://github.com/SherRao/Tab/issues/444)) ([a8adb5a](https://github.com/SherRao/Tab/commit/a8adb5a09d58f07a08c918947c948c98c9037b40))
* **participants:** join a tab only by accepting an invitation ([#441](https://github.com/SherRao/Tab/issues/441)) ([3303513](https://github.com/SherRao/Tab/commit/3303513e17282d026aa67be5a9648e8cff0017d7))


### Styles

* **event:** say invited, and explain it only in the invitation card ([#443](https://github.com/SherRao/Tab/issues/443)) ([c59e6cd](https://github.com/SherRao/Tab/commit/c59e6cdcc3fb72d3d04061eac1323d99731c630e))

## [0.21.1](https://github.com/SherRao/Tab/compare/v0.21.0...v0.21.1) (2026-12-28)


### Documentation

* bring the readme up to date ([#439](https://github.com/SherRao/Tab/issues/439)) ([f2b0d2b](https://github.com/SherRao/Tab/commit/f2b0d2beee6d47cb8ffef4204a632aa757772c94))


### Miscellaneous Chores

* **deps:** bump resend from 6.50.1 to 6.51.2 ([#438](https://github.com/SherRao/Tab/issues/438)) ([4c25836](https://github.com/SherRao/Tab/commit/4c25836868a3249e6b28818b89304467fb9a16fe))

## [0.21.0](https://github.com/SherRao/Tab/compare/v0.20.0...v0.21.0) (2026-12-28)


### Features

* **auth:** offer a payment handle at signup and prompt for one when owed ([#432](https://github.com/SherRao/Tab/issues/432)) ([3bb8701](https://github.com/SherRao/Tab/commit/3bb87017f82b2b7d4b2d142369583bf85a1dd11e))
* **auth:** split signup into three steps ([#437](https://github.com/SherRao/Tab/issues/437)) ([bc735f9](https://github.com/SherRao/Tab/commit/bc735f904c8a5854b6f4aeb1097e178e66ee0d3d))


### Documentation

* **openspec:** archive payment handle and signup picture changes ([#433](https://github.com/SherRao/Tab/issues/433)) ([55bcb1b](https://github.com/SherRao/Tab/commit/55bcb1be56fe01b5748b0e8922562c211266401f))


### Styles

* **event:** make the payment handle prompt a button ([#435](https://github.com/SherRao/Tab/issues/435)) ([4f76fac](https://github.com/SherRao/Tab/commit/4f76fac454d52ba5c6516366be13afdf65a664aa))


### Tests

* prune redundant tests and add the test-audit skill ([#436](https://github.com/SherRao/Tab/issues/436)) ([9e20018](https://github.com/SherRao/Tab/commit/9e200185da16e95b8a3e6de20b53658b78bf629c))

## [0.20.0](https://github.com/SherRao/Tab/compare/v0.19.1...v0.20.0) (2026-12-26)


### Features

* **expenses:** replace split modes with a total-first receipt editor ([#429](https://github.com/SherRao/Tab/issues/429)) ([0e38e36](https://github.com/SherRao/Tab/commit/0e38e365e1cd6ccfc50c82fb46c92a432c9a7868))


### Documentation

* **openspec:** archive receipt-editor-no-modes ([#430](https://github.com/SherRao/Tab/issues/430)) ([95d82f1](https://github.com/SherRao/Tab/commit/95d82f1ce65bd31874dcbc09d20b8b7bad268195))


### Miscellaneous Chores

* **admin:** link the overview figures to their reports ([#431](https://github.com/SherRao/Tab/issues/431)) ([2eb2e7a](https://github.com/SherRao/Tab/commit/2eb2e7a6aabaaf84b0251b995512e0d6aa89c999))
* **admin:** list every account in the admin panel ([#427](https://github.com/SherRao/Tab/issues/427)) ([9337aaa](https://github.com/SherRao/Tab/commit/9337aaaa9e60b662f3e46687b7eb479d7beff1c1))
* **deps:** bump oxfmt from 0.83.0 to 0.84.0 ([#426](https://github.com/SherRao/Tab/issues/426)) ([0b38e1d](https://github.com/SherRao/Tab/commit/0b38e1dea8b9bb0bbf7f69ef99c341a5e62d4df4))
* **deps:** bump oxlint from 1.98.0 to 1.99.0 ([#425](https://github.com/SherRao/Tab/issues/425)) ([43a6e91](https://github.com/SherRao/Tab/commit/43a6e91716d2a484782b88245513e3eabee70205))
* **deps:** bump resend from 6.50.0 to 6.50.1 ([#424](https://github.com/SherRao/Tab/issues/424)) ([305dc15](https://github.com/SherRao/Tab/commit/305dc15523007fa488df76ff69374751e20090e1))

## [0.19.1](https://github.com/SherRao/Tab/compare/v0.19.0...v0.19.1) (2026-12-25)


### Documentation

* **openspec:** archive add-admin-reports ([#422](https://github.com/SherRao/Tab/issues/422)) ([e208721](https://github.com/SherRao/Tab/commit/e208721ac0c1e74a9329095fb237cab4aeac0ad7))

## [0.19.0](https://github.com/SherRao/Tab/compare/v0.18.1...v0.19.0) (2026-12-24)


### Features

* **event:** add draft tabs that hold back payments ([#416](https://github.com/SherRao/Tab/issues/416)) ([afe228b](https://github.com/SherRao/Tab/commit/afe228bc83ae43e340d4a163ce1aa6234c626a64))
* **event:** update an open tab page when others change it ([#421](https://github.com/SherRao/Tab/issues/421)) ([aa87c76](https://github.com/SherRao/Tab/commit/aa87c769da7f0a6132e2bdb058a5ed36de91d8e0))
* **payments:** show how to pay someone when you owe them ([#419](https://github.com/SherRao/Tab/issues/419)) ([22aeaaa](https://github.com/SherRao/Tab/commit/22aeaaadcaf631e9276566de6fdc871aa04d60e4))


### Bug Fixes

* **ui:** stop the header and page shifting between pages ([#420](https://github.com/SherRao/Tab/issues/420)) ([4c62f5e](https://github.com/SherRao/Tab/commit/4c62f5e0b5ef976f4e69bbccf686fde9ac6a83af))


### Documentation

* **openspec:** archive event page hybrid layout ([#415](https://github.com/SherRao/Tab/issues/415)) ([b949547](https://github.com/SherRao/Tab/commit/b94954791ca2b0fa897d80b05688bc4806a873b8))


### Miscellaneous Chores

* **docs:** delete pr-assets screenshots ([#418](https://github.com/SherRao/Tab/issues/418)) ([576d665](https://github.com/SherRao/Tab/commit/576d665ec8c761f9c649a54c0b344c408d3333d6))

## [0.18.1](https://github.com/SherRao/Tab/compare/v0.18.0...v0.18.1) (2026-12-23)


### Bug Fixes

* **people:** open the account dropdown above the input near the screen bottom ([#413](https://github.com/SherRao/Tab/issues/413)) ([5d2493e](https://github.com/SherRao/Tab/commit/5d2493ee410cf4bb129befe23b1a07c1e5fe341f))

## [0.18.0](https://github.com/SherRao/Tab/compare/v0.17.0...v0.18.0) (2026-12-23)


### Features

* **people:** search accounts by display name and suggest familiar ones ([#408](https://github.com/SherRao/Tab/issues/408)) ([9da81aa](https://github.com/SherRao/Tab/commit/9da81aa7542824360783e6b176198b644852017d))


### Bug Fixes

* **expenses:** share spare cents fairly across a tab ([#411](https://github.com/SherRao/Tab/issues/411)) ([538b2b0](https://github.com/SherRao/Tab/commit/538b2b048debff444f1aa4e66e85778384943272))


### Documentation

* **openspec:** archive fair-spare-cents ([#412](https://github.com/SherRao/Tab/issues/412)) ([d854189](https://github.com/SherRao/Tab/commit/d8541891c9f4c3514f34552d95dad8b58b46265b))
* **openspec:** archive fuzzy people search change ([#409](https://github.com/SherRao/Tab/issues/409)) ([d7592cc](https://github.com/SherRao/Tab/commit/d7592cc7f239db180e6666675929e80afb857b88))


### Miscellaneous Chores

* **deps:** bump es-toolkit from 1.51.0 to 1.54.0 ([#406](https://github.com/SherRao/Tab/issues/406)) ([c206300](https://github.com/SherRao/Tab/commit/c2063001418e506f031a1fcab5dac9ea0c21709e))
* **deps:** bump lenis from 1.3.31 to 1.3.32 ([#405](https://github.com/SherRao/Tab/issues/405)) ([6b2cd99](https://github.com/SherRao/Tab/commit/6b2cd990ea58968be3626aa1a6b8afe449edb9ea))
* **deps:** bump resend from 6.48.0 to 6.50.0 ([#404](https://github.com/SherRao/Tab/issues/404)) ([3c2aa85](https://github.com/SherRao/Tab/commit/3c2aa85998039b8936c06f5fa2260407c8556c87))

## [0.17.0](https://github.com/SherRao/Tab/compare/v0.16.2...v0.17.0) (2026-12-22)


### Features

* **admin:** report usage and every tab to the admin panel ([#402](https://github.com/SherRao/Tab/issues/402)) ([f2729ad](https://github.com/SherRao/Tab/commit/f2729ad3f31f0760f9b77bc9d3b9e101f7c12b19))


### Documentation

* **openspec:** archive azure receipt scanning ([#401](https://github.com/SherRao/Tab/issues/401)) ([69b41b6](https://github.com/SherRao/Tab/commit/69b41b6367df65a41bbd883dab7dbc935f97fbc7))

## [0.16.2](https://github.com/SherRao/Tab/compare/v0.16.1...v0.16.2) (2026-12-22)


### Bug Fixes

* **landing:** make the comparison table's sideways scroll clear on phones ([#399](https://github.com/SherRao/Tab/issues/399)) ([b3f8da2](https://github.com/SherRao/Tab/commit/b3f8da2a6a899daafd2129195e760af162694b06))


### Miscellaneous Chores

* **deps:** bump eslint-config-next from 16.5.1 to 16.5.3 ([#395](https://github.com/SherRao/Tab/issues/395)) ([494cb6b](https://github.com/SherRao/Tab/commit/494cb6b39ace675c32da94beba572eccf24fc3ee))
* **deps:** bump lenis from 1.3.30 to 1.3.31 ([#396](https://github.com/SherRao/Tab/issues/396)) ([9461e13](https://github.com/SherRao/Tab/commit/9461e1318d0241f8ddee0a607da8ab94e8e43a0b))
* **deps:** bump next from 16.5.1 to 16.5.3 ([#397](https://github.com/SherRao/Tab/issues/397)) ([05ca91e](https://github.com/SherRao/Tab/commit/05ca91ede572b0f3ff048b350765ae0fa36b1aeb))
* **deps:** bump resend from 6.45.0 to 6.48.0 ([#398](https://github.com/SherRao/Tab/issues/398)) ([ddd574b](https://github.com/SherRao/Tab/commit/ddd574b1e85a7895783cbacdd0c12ceeca776884))

## [0.16.1](https://github.com/SherRao/Tab/compare/v0.16.0...v0.16.1) (2026-12-18)


### Documentation

* **content:** add the release note for the notifications release ([#394](https://github.com/SherRao/Tab/issues/394)) ([d87aee4](https://github.com/SherRao/Tab/commit/d87aee4d04e887de0da14c4c8c7c9fe557df8e98))


### Continuous Integration

* **release:** draft release notes from a workflow the action supports ([#391](https://github.com/SherRao/Tab/issues/391)) ([cb6b672](https://github.com/SherRao/Tab/commit/cb6b672b18f2f254dbbcb2aec6c55fb79400695a))
* **release:** draft release notes on request and gate the release PR ([#393](https://github.com/SherRao/Tab/issues/393)) ([57d37ae](https://github.com/SherRao/Tab/commit/57d37aea331a8348bcd38b2ea3573b140adc2093))

## [0.16.0](https://github.com/SherRao/Tab/compare/v0.15.0...v0.16.0) (2026-12-18)


### Features

* **notifications:** add the header bell and email notifications ([#381](https://github.com/SherRao/Tab/issues/381)) ([75ef8c8](https://github.com/SherRao/Tab/commit/75ef8c81023ad869b33475ddf2f5c5663206d221))
* **notifications:** announce releases in plain language ([#389](https://github.com/SherRao/Tab/issues/389)) ([92c6723](https://github.com/SherRao/Tab/commit/92c67231762f2674b91632708eb1ee66862bd12b))


### Documentation

* **openspec:** archive notifications change ([#382](https://github.com/SherRao/Tab/issues/382)) ([2768ab8](https://github.com/SherRao/Tab/commit/2768ab89b530d3bd7e24b11a29b3cf18ce415a2c))
* **openspec:** archive release notifications change ([#390](https://github.com/SherRao/Tab/issues/390)) ([e801a68](https://github.com/SherRao/Tab/commit/e801a680b69480fd284170b81bc49c3a029c6e92))
* **openspec:** propose release notifications ([#383](https://github.com/SherRao/Tab/issues/383)) ([3583965](https://github.com/SherRao/Tab/commit/35839657989e77701024f4751c1bcce3846a1208))


### Miscellaneous Chores

* **deps:** bump @types/react from 19.3.3 to 19.3.4 ([#387](https://github.com/SherRao/Tab/issues/387)) ([5ccb0cd](https://github.com/SherRao/Tab/commit/5ccb0cd2a782a9b6f11bc588238efd0d70c5325e))
* **deps:** bump oxfmt from 0.82.0 to 0.83.0 ([#385](https://github.com/SherRao/Tab/issues/385)) ([f5c3093](https://github.com/SherRao/Tab/commit/f5c3093417798e55abea807c2712f2eb670de751))
* **deps:** bump oxlint from 1.97.0 to 1.98.0 ([#386](https://github.com/SherRao/Tab/issues/386)) ([373cdcd](https://github.com/SherRao/Tab/commit/373cdcdd015b169f2a9df81b6117645aa36ab104))
* **deps:** bump resend from 6.44.0 to 6.45.0 ([#388](https://github.com/SherRao/Tab/issues/388)) ([f3ceb6e](https://github.com/SherRao/Tab/commit/f3ceb6ed232f3bdf478cb8b63677683d5ba4c57c))

## [0.15.0](https://github.com/SherRao/Tab/compare/v0.14.1...v0.15.0) (2026-12-16)


### Features

* **event:** add an optional tab description ([#374](https://github.com/SherRao/Tab/issues/374)) ([9471779](https://github.com/SherRao/Tab/commit/947177979be1bf5e9e8d0bfc130c4a5133432de0))
* **event:** let the owner hand a tab to another participant ([#376](https://github.com/SherRao/Tab/issues/376)) ([7c2d27f](https://github.com/SherRao/Tab/commit/7c2d27f9fc9cdbe1ec43d166bcf774cfcc39c856))


### Bug Fixes

* **content:** reword the balance heading and landing copy ([#379](https://github.com/SherRao/Tab/issues/379)) ([a86298b](https://github.com/SherRao/Tab/commit/a86298b23717aa46bcd8e2cec25e0e2b76897254))
* **receipts:** remove azure scan disclosure from scanner ([#380](https://github.com/SherRao/Tab/issues/380)) ([ae44da3](https://github.com/SherRao/Tab/commit/ae44da3c8dd41dbb09898fe21874404eb021e2ee))


### Documentation

* **openspec:** archive tab-description change ([#375](https://github.com/SherRao/Tab/issues/375)) ([56850dd](https://github.com/SherRao/Tab/commit/56850ddf1d75d8345e2843666b88037f255d8637))
* **openspec:** archive transfer-tab-ownership ([#377](https://github.com/SherRao/Tab/issues/377)) ([9b6d1e4](https://github.com/SherRao/Tab/commit/9b6d1e4a8eb5fd7f64279ae233cebb87e0f0fd58))

## [0.14.1](https://github.com/SherRao/Tab/compare/v0.14.0...v0.14.1) (2026-12-16)


### Miscellaneous Chores

* **deps:** bump vite from 8.3.5 to 8.4.4 ([#370](https://github.com/SherRao/Tab/issues/370)) ([eb1366a](https://github.com/SherRao/Tab/commit/eb1366a42db6ebe8c518fbac1130df657de7dc9a))

## [0.14.0](https://github.com/SherRao/Tab/compare/v0.13.2...v0.14.0) (2026-12-16)


### Features

* **event:** show your own payments first and put the sections in tabs ([#371](https://github.com/SherRao/Tab/issues/371)) ([02d44f5](https://github.com/SherRao/Tab/commit/02d44f50d84eff8a80c2deb2cd625c230acadcf7))
* **receipts:** read receipts with Azure ([#311](https://github.com/SherRao/Tab/issues/311)) ([9c11e7f](https://github.com/SherRao/Tab/commit/9c11e7fd76243c7a9f81ed7c72579bbefa67a53d))

## [0.13.2](https://github.com/SherRao/Tab/compare/v0.13.1...v0.13.2) (2026-12-16)


### Miscellaneous Chores

* **deps:** bump tsx from 4.23.15 to 4.23.16 ([#368](https://github.com/SherRao/Tab/issues/368)) ([f1c797b](https://github.com/SherRao/Tab/commit/f1c797bca4b1fbf3b3a2aa8e2afb4c23d5300bb7))

## [0.13.1](https://github.com/SherRao/Tab/compare/v0.13.0...v0.13.1) (2026-12-15)


### Bug Fixes

* **event:** write groups and claim approvals in one transaction ([#354](https://github.com/SherRao/Tab/issues/354)) ([5d4fce3](https://github.com/SherRao/Tab/commit/5d4fce3e6c55a20c1111536ca1ee2e28b1209b2d))
* **expenses:** keep the default payer after re-scanning a receipt ([#352](https://github.com/SherRao/Tab/issues/352)) ([0cff987](https://github.com/SherRao/Tab/commit/0cff987d0ca4dac97c7826ab817e6effc9129b6a))
* **expenses:** validate the split mode when updating an expense ([#353](https://github.com/SherRao/Tab/issues/353)) ([81300e4](https://github.com/SherRao/Tab/commit/81300e47624720d44ef3281700b164be7b734890))
* **layout:** keep the footer at the bottom of short pages ([#367](https://github.com/SherRao/Tab/issues/367)) ([e27ed10](https://github.com/SherRao/Tab/commit/e27ed10365870c13930ace7ac36c75775c7f764c))
* **payments:** reset the payment form when a different transfer opens ([#351](https://github.com/SherRao/Tab/issues/351)) ([39a355c](https://github.com/SherRao/Tab/commit/39a355c90684d4fa8a964b399673ef9afeefc25d))


### Code Refactoring

* simplify shared logic across the codebase ([#350](https://github.com/SherRao/Tab/issues/350)) ([e1463ce](https://github.com/SherRao/Tab/commit/e1463ce0892cc3232e9aa2efefd70bfcf16db5b5))

## [0.13.0](https://github.com/SherRao/Tab/compare/v0.12.0...v0.13.0) (2026-12-15)


### Features

* **auth:** choose a picture on the signup form ([#349](https://github.com/SherRao/Tab/issues/349)) ([bb9210b](https://github.com/SherRao/Tab/commit/bb9210bd64dd8bb7ccd619b482184f3c10b2b7f3))
* **payments:** let the person owed record a payment someone else made ([#361](https://github.com/SherRao/Tab/issues/361)) ([2ce8166](https://github.com/SherRao/Tab/commit/2ce8166adce3ed54a798c3b81c73056333424737))
* **receipts:** name who bears the unlisted part of a receipt ([#358](https://github.com/SherRao/Tab/issues/358)) ([c192108](https://github.com/SherRao/Tab/commit/c1921089f8981fb1124a598a31bd3e40663dac26))


### Bug Fixes

* **event:** show who a total receipt is split between ([#356](https://github.com/SherRao/Tab/issues/356)) ([116db39](https://github.com/SherRao/Tab/commit/116db39f92305ac8fe6066e70f7add52446ae443))
* **expenses:** let a line item be assigned to a group ([#362](https://github.com/SherRao/Tab/issues/362)) ([72f1e55](https://github.com/SherRao/Tab/commit/72f1e55ca36dc5c99c72611b76108fe862a359c1))
* **expenses:** require a line item name and at least one line for itemized splits ([#355](https://github.com/SherRao/Tab/issues/355)) ([ca77299](https://github.com/SherRao/Tab/commit/ca772998977c35a906b4e1a75e779eb1b3928a1f))
* **payments:** open the payment editor as a modal ([#364](https://github.com/SherRao/Tab/issues/364)) ([f7bb7f4](https://github.com/SherRao/Tab/commit/f7bb7f4caa724a1e2ed1829721fb53a0f30c7515))
* **receipts:** confirm receipt deletes in an in-app dialog ([#365](https://github.com/SherRao/Tab/issues/365)) ([a05af4b](https://github.com/SherRao/Tab/commit/a05af4b2128a2b8169fa987fbd4c47e6ba4bf74d))


### Documentation

* **openspec:** note that the welcome step shipped in [#346](https://github.com/SherRao/Tab/issues/346) ([#357](https://github.com/SherRao/Tab/issues/357)) ([ac6a0b1](https://github.com/SherRao/Tab/commit/ac6a0b1bded4ed99fd33bc96f045d7e46c34c2bc))


### Miscellaneous Chores

* **deps:** bump resend from 6.43.2 to 6.44.0 ([#347](https://github.com/SherRao/Tab/issues/347)) ([2193313](https://github.com/SherRao/Tab/commit/219331380cf9ef90f3704449ffe774baa8a8523e))

## [0.12.0](https://github.com/SherRao/Tab/compare/v0.11.1...v0.12.0) (2026-12-15)


### Features

* **auth:** offer an optional profile picture after signup ([#346](https://github.com/SherRao/Tab/issues/346)) ([8a67de0](https://github.com/SherRao/Tab/commit/8a67de0786b5ac2480e1a2152ec71b214866c410))


### Bug Fixes

* **event:** let settled balance rows open their breakdown ([#341](https://github.com/SherRao/Tab/issues/341)) ([d40aa64](https://github.com/SherRao/Tab/commit/d40aa64639284720e62965a8193c4c49c4c56d14))
* **event:** make the balance breakdown easier to scan ([#343](https://github.com/SherRao/Tab/issues/343)) ([8294817](https://github.com/SherRao/Tab/commit/829481769790275a07b70538331b5910e6298ac0))

## [0.11.1](https://github.com/SherRao/Tab/compare/v0.11.0...v0.11.1) (2026-12-15)


### Bug Fixes

* **expenses:** fill an empty total from the line items ([#337](https://github.com/SherRao/Tab/issues/337)) ([07d0092](https://github.com/SherRao/Tab/commit/07d009265bf50783a3a0bd91e0d1bbc3bde74c87))
* **ui:** keep wheel scrolling inside the modal ([#336](https://github.com/SherRao/Tab/issues/336)) ([fdedef1](https://github.com/SherRao/Tab/commit/fdedef1824899b7bda312d3a2aeff70c9914c626))

## [0.11.0](https://github.com/SherRao/Tab/compare/v0.10.0...v0.11.0) (2026-12-15)


### Features

* **account:** add 126 profile pictures and a searchable picker ([#313](https://github.com/SherRao/Tab/issues/313)) ([99a621a](https://github.com/SherRao/Tab/commit/99a621a043ff10c0bb22d5eb55217fef5de25dd9))
* **event:** color people by their picture ([#312](https://github.com/SherRao/Tab/issues/312)) ([98d8e0e](https://github.com/SherRao/Tab/commit/98d8e0e3ac6d832263925df6ab6ee06c23e47fe1))
* **expenses:** add an optional date and time to receipts ([#328](https://github.com/SherRao/Tab/issues/328)) ([e544ee6](https://github.com/SherRao/Tab/commit/e544ee6a7364e789d75d717801a61733935f2901))
* **expenses:** default paid by to the viewer's participant ([#323](https://github.com/SherRao/Tab/issues/323)) ([61adeea](https://github.com/SherRao/Tab/commit/61adeea83d1cf54ff4b063501537dda023e93faf))


### Bug Fixes

* **auth:** link invited people when they sign in with that email ([#327](https://github.com/SherRao/Tab/issues/327)) ([c21b0b0](https://github.com/SherRao/Tab/commit/c21b0b0436d1f3b29213f7a6674144f6efd81e98))
* **event:** let signed-out visitors start a claim ([#324](https://github.com/SherRao/Tab/issues/324)) ([2f549ed](https://github.com/SherRao/Tab/commit/2f549edcad583bba131e156e6ed60daef110c1b1))
* **event:** name the tab in link previews ([#322](https://github.com/SherRao/Tab/issues/322)) ([6bd5749](https://github.com/SherRao/Tab/commit/6bd57490025c014ccfbd75cfa11d1655396728bc))
* **event:** only let people on the tab change it ([#326](https://github.com/SherRao/Tab/issues/326)) ([c8ff0b3](https://github.com/SherRao/Tab/commit/c8ff0b37c52eada9874bcf7ad1dc6649cea2bb9e))
* **ui:** point the torn receipt edge down ([#332](https://github.com/SherRao/Tab/issues/332)) ([3bd0e39](https://github.com/SherRao/Tab/commit/3bd0e39b94bc61949792fff05f29a9cc32eef55a))


### Documentation

* **openspec:** archive person-colors ([#331](https://github.com/SherRao/Tab/issues/331)) ([f0f9242](https://github.com/SherRao/Tab/commit/f0f9242780ac386f562ad93cf96a5d48233845cd))
* **openspec:** archive receipt-date-time ([#329](https://github.com/SherRao/Tab/issues/329)) ([3467240](https://github.com/SherRao/Tab/commit/34672402e8adbca7b947bb1ac64f4b15a7855e31))


### Code Refactoring

* **auth:** build sign-in links with one helper ([#325](https://github.com/SherRao/Tab/issues/325)) ([e3038be](https://github.com/SherRao/Tab/commit/e3038be7c1cc177e44b936f7b41ff5ad027bca88))
* **ui:** tidy the person color code and tests ([#330](https://github.com/SherRao/Tab/issues/330)) ([5ba9a5d](https://github.com/SherRao/Tab/commit/5ba9a5d07cf22dd13591ee0597079ffdbe2f9560))


### Tests

* **ledger:** keep the random allocation test from drawing all zeros ([#333](https://github.com/SherRao/Tab/issues/333)) ([44c5e84](https://github.com/SherRao/Tab/commit/44c5e84dcc4f59e0a03a875c1cdbb116a4274f63))

## [0.10.0](https://github.com/SherRao/Tab/compare/v0.9.0...v0.10.0) (2026-12-14)


### Features

* **email:** style sign-in and invitation emails as receipts ([#301](https://github.com/SherRao/Tab/issues/301)) ([32870ae](https://github.com/SherRao/Tab/commit/32870ae2d7b9559c7657837fbd608a0b8ea3c7f9))


### Bug Fixes

* **auth:** keep people signed in while they use Tab ([#310](https://github.com/SherRao/Tab/issues/310)) ([de27802](https://github.com/SherRao/Tab/commit/de2780218d2b5c76db3293a8b82ee2bab5eb99d3))
* **event:** delete tabs that have recorded payments ([#308](https://github.com/SherRao/Tab/issues/308)) ([e05b865](https://github.com/SherRao/Tab/commit/e05b865d2733dde19e89ae3e0dfd4b51226534a6))
* **event:** don't leave a half-made tab when creating one fails ([#309](https://github.com/SherRao/Tab/issues/309)) ([19b7fdf](https://github.com/SherRao/Tab/commit/19b7fdf85099a57f773457e0346bfbbed06805c4))
* **ui:** inset the dropdown chevron from the border ([#303](https://github.com/SherRao/Tab/issues/303)) ([2fa7c30](https://github.com/SherRao/Tab/commit/2fa7c30bfe12645446a6f09695614f56dab112d9))


### Documentation

* **openspec:** archive google-sign-in and sync its specs ([#302](https://github.com/SherRao/Tab/issues/302)) ([609d5ef](https://github.com/SherRao/Tab/commit/609d5ef82ca6cca0e71c286173a6cd1359023a01))
* **openspec:** archive tab-currency and tabs-list-balances ([#306](https://github.com/SherRao/Tab/issues/306)) ([cfe83a0](https://github.com/SherRao/Tab/commit/cfe83a0f7acd9dd4319d4f6864c44fc7cd1811cc))
* **openspec:** check off google sign-in manual QA ([#305](https://github.com/SherRao/Tab/issues/305)) ([69bc565](https://github.com/SherRao/Tab/commit/69bc56524e3ed066fe6180f2ba1a285a66f8de40))
* **openspec:** restore the participants spec and match specs to the app ([#307](https://github.com/SherRao/Tab/issues/307)) ([3bdddf2](https://github.com/SherRao/Tab/commit/3bdddf2dfa85eb4e6d49a062c343f721cd91425a))

## [0.9.0](https://github.com/SherRao/Tab/compare/v0.8.4...v0.9.0) (2026-12-14)


### Features

* **auth:** add sign in with google ([#291](https://github.com/SherRao/Tab/issues/291)) ([ba684ef](https://github.com/SherRao/Tab/commit/ba684ef06ffa181a379b3bab409d936d0749b6d8))
* **event:** confirm claims and allow one per person on a tab ([#293](https://github.com/SherRao/Tab/issues/293)) ([d249d2c](https://github.com/SherRao/Tab/commit/d249d2cbcb9db23484109ae91f6b33aa2bde9e61))
* **privacy:** add a public privacy page ([#296](https://github.com/SherRao/Tab/issues/296)) ([95454a1](https://github.com/SherRao/Tab/commit/95454a1bed65ed3e96ee31073d72175bbba73b40))
* **ui:** link to bug and feature request forms from the footer ([#292](https://github.com/SherRao/Tab/issues/292)) ([2e69251](https://github.com/SherRao/Tab/commit/2e69251759ae39fe1c6a0dd6ff054aee26fb4292))


### Documentation

* **openspec:** archive one-claim-per-tab and sync its spec ([#295](https://github.com/SherRao/Tab/issues/295)) ([a28d11e](https://github.com/SherRao/Tab/commit/a28d11e3f840b03e021c3f0e310e52ce61364cea))
* **openspec:** archive privacy-policy and sync its spec ([#300](https://github.com/SherRao/Tab/issues/300)) ([87a0aa5](https://github.com/SherRao/Tab/commit/87a0aa5caab6fd44d5e5ab5683788c529cae961d))


### Miscellaneous Chores

* **deps:** bump @types/node from 26.6.11 to 26.6.12 ([#298](https://github.com/SherRao/Tab/issues/298)) ([704d359](https://github.com/SherRao/Tab/commit/704d35919f7d0d5d86d6c8ef3b73b82d39795e2f))
* **deps:** bump postgres from 4.2.0 to 4.3.0 ([#297](https://github.com/SherRao/Tab/issues/297)) ([439bf7f](https://github.com/SherRao/Tab/commit/439bf7f9c2e05c64f5a1154a55915a0002d9639a))
* **deps:** bump resend from 6.42.0 to 6.43.2 ([#299](https://github.com/SherRao/Tab/issues/299)) ([45bd6e0](https://github.com/SherRao/Tab/commit/45bd6e0037dfbf66787b2f68e518672b01e611ea))

## [0.8.4](https://github.com/SherRao/Tab/compare/v0.8.3...v0.8.4) (2026-12-11)


### Bug Fixes

* **auth:** log claim conflicts during sign-in ([#284](https://github.com/SherRao/Tab/issues/284)) ([64a62af](https://github.com/SherRao/Tab/commit/64a62aff56103e7029d1ae9cd379565f187ab946))
* **auth:** tell people when an invite wasn't linked ([#287](https://github.com/SherRao/Tab/issues/287)) ([3fd02e5](https://github.com/SherRao/Tab/commit/3fd02e5d2860a6f75777bbb06943b9c339f59cdb))
* **errors:** show why a server action was rejected in production ([#289](https://github.com/SherRao/Tab/issues/289)) ([58eb5e1](https://github.com/SherRao/Tab/commit/58eb5e11b69de1d0305efbcb42c35d48aac04901))
* **expenses:** disable the group dialog's buttons while saving ([#283](https://github.com/SherRao/Tab/issues/283)) ([d35a9a8](https://github.com/SherRao/Tab/commit/d35a9a81b364162b6eb75d4fc4c1f51d549b0612))
* **receipts:** recognise Japanese total and tax labels ([#285](https://github.com/SherRao/Tab/issues/285)) ([0270011](https://github.com/SherRao/Tab/commit/0270011a9e2026eb0f5a125b659bc4fc1ee264ca))
* **receipts:** skip numbered lines on zero-decimal tabs ([#288](https://github.com/SherRao/Tab/issues/288)) ([ec65e59](https://github.com/SherRao/Tab/commit/ec65e594e248d830d174b944e7dc32e3e71ec6df))
* **ui:** link signed-in users back to the landing page from the header ([#290](https://github.com/SherRao/Tab/issues/290)) ([e99a9ec](https://github.com/SherRao/Tab/commit/e99a9ec103aa3834b12bcf1150357e8e60b1e788))

## [0.8.3](https://github.com/SherRao/Tab/compare/v0.8.2...v0.8.3) (2026-12-11)


### Bug Fixes

* **auth:** send signed-in visitors on to the next page from /signin ([#276](https://github.com/SherRao/Tab/issues/276)) ([4e521e5](https://github.com/SherRao/Tab/commit/4e521e555a1fb50db03c6c606ebdeb9284295660))
* **event:** hide the create form's progress bars from screen readers ([#278](https://github.com/SherRao/Tab/issues/278)) ([b305ea8](https://github.com/SherRao/Tab/commit/b305ea8a9f8d29b0da3f89a7fdd15fba212c6db0))
* **expenses:** reject negative quantities in the editor and on save ([#281](https://github.com/SherRao/Tab/issues/281)) ([fffb75b](https://github.com/SherRao/Tab/commit/fffb75bf87d10c5074c36672a367ff1a35272aad))
* **expenses:** reject unreadable amounts instead of misreading them ([#282](https://github.com/SherRao/Tab/issues/282)) ([b2984e7](https://github.com/SherRao/Tab/commit/b2984e77747051cfc3fdc1b1cffc955e5c0152bd))
* **expenses:** show percent shares with their decimals ([#277](https://github.com/SherRao/Tab/issues/277)) ([13d7f64](https://github.com/SherRao/Tab/commit/13d7f642e0a7ffb81c099552d25cb993e19e9406))
* **expenses:** start manual entry with one blank line item ([#275](https://github.com/SherRao/Tab/issues/275)) ([145e39a](https://github.com/SherRao/Tab/commit/145e39aeb57ccbb48b9f85373c727b342cc1bc69))


### Code Refactoring

* **marketing:** take the receipt art's currency symbol from the formatter ([#280](https://github.com/SherRao/Tab/issues/280)) ([4ca4fbc](https://github.com/SherRao/Tab/commit/4ca4fbcb26db2bd330dc86745cfc0ea9404deeb6))

## [0.8.2](https://github.com/SherRao/Tab/compare/v0.8.1...v0.8.2) (2026-12-11)


### Bug Fixes

* **auth:** surface database errors during signup ([#257](https://github.com/SherRao/Tab/issues/257)) ([b95a41d](https://github.com/SherRao/Tab/commit/b95a41db9b6fbca88b2e064734b63a83a6be5df3))
* **receipts:** scan receipts in currencies without decimals ([#258](https://github.com/SherRao/Tab/issues/258)) ([3ff0040](https://github.com/SherRao/Tab/commit/3ff004014153446d19093cff47416fba3a52e4fb))
* **ui:** report copy link failures instead of showing copied ([#253](https://github.com/SherRao/Tab/issues/253)) ([269526e](https://github.com/SherRao/Tab/commit/269526e9fb584377a0fa6061702454f7aaf6bd35))


### Code Refactoring

* **app:** remove slop from route files ([#261](https://github.com/SherRao/Tab/issues/261)) ([8006d99](https://github.com/SherRao/Tab/commit/8006d99df6cce08f644a3ab9338f04ed5819ec93))
* **components:** remove slop from account, form and people screens ([#259](https://github.com/SherRao/Tab/issues/259)) ([0427b9c](https://github.com/SherRao/Tab/commit/0427b9cc88123f7767bb060f4ec400459dc42bc0))
* **event:** remove slop from dashboard components ([#255](https://github.com/SherRao/Tab/issues/255)) ([0d6e8f5](https://github.com/SherRao/Tab/commit/0d6e8f5f561555da0bb352ebd7bf026dc8bac98d))
* **expense:** remove slop from the expense editor ([#260](https://github.com/SherRao/Tab/issues/260)) ([e07650f](https://github.com/SherRao/Tab/commit/e07650f57eeeddbc4a544f8b4bcc3adaaf675bae))
* **lib:** remove slop from shared helpers ([#256](https://github.com/SherRao/Tab/issues/256)) ([f818e38](https://github.com/SherRao/Tab/commit/f818e382629db05c2312f02a557418d1f310ee79))
* **ui:** remove slop from shared primitives ([#252](https://github.com/SherRao/Tab/issues/252)) ([36c50fc](https://github.com/SherRao/Tab/commit/36c50fc028bebe372cf99e1e858c92a7010448e3))

## [0.8.1](https://github.com/SherRao/Tab/compare/v0.8.0...v0.8.1) (2026-12-11)


### Miscellaneous Chores

* **deps:** bump eslint-config-next from 16.5.0 to 16.5.1 ([#249](https://github.com/SherRao/Tab/issues/249)) ([fc1b385](https://github.com/SherRao/Tab/commit/fc1b385d49f76f018a36f4ae96d60042b832918e))
* **deps:** bump next from 16.5.0 to 16.5.1 ([#247](https://github.com/SherRao/Tab/issues/247)) ([9fb8139](https://github.com/SherRao/Tab/commit/9fb813921121fd7b35a910a4683e0a4d2b127227))
* **deps:** bump oxfmt from 0.81.0 to 0.82.0 ([#250](https://github.com/SherRao/Tab/issues/250)) ([d7658ba](https://github.com/SherRao/Tab/commit/d7658ba18a72779f10d2e562e4c39aa50b161c5b))
* **deps:** bump oxlint from 1.96.0 to 1.97.0 ([#248](https://github.com/SherRao/Tab/issues/248)) ([556b792](https://github.com/SherRao/Tab/commit/556b792e0d58fbb32f7041afc191286cbfad3b42))

## [0.8.0](https://github.com/SherRao/Tab/compare/v0.7.1...v0.8.0) (2026-12-11)


### Features

* **event:** add net-balance bars and polish every screen ([#238](https://github.com/SherRao/Tab/issues/238)) ([88c339b](https://github.com/SherRao/Tab/commit/88c339b7b78b584000dcc67b51aa0ae455c4b75f))
* **event:** support a currency per tab and a default per account ([#243](https://github.com/SherRao/Tab/issues/243)) ([d2c9676](https://github.com/SherRao/Tab/commit/d2c9676709534be32278ec9cf6cf920a2f5f8623))
* **tabs:** show each tab's total and your balance on the tabs list ([#242](https://github.com/SherRao/Tab/issues/242)) ([42c524a](https://github.com/SherRao/Tab/commit/42c524aae6757f685727ee6148e2d4f8353b0af5))
* **ui:** title browser tabs by page and tab name ([#241](https://github.com/SherRao/Tab/issues/241)) ([898ed9a](https://github.com/SherRao/Tab/commit/898ed9adbc1afa4e5586e2b3d347230b16ff68af))


### Bug Fixes

* **payments:** render payment history dates the same on server and client ([#245](https://github.com/SherRao/Tab/issues/245)) ([ba55881](https://github.com/SherRao/Tab/commit/ba55881fd8e807e72f2b28f2205474a282a14185))
* **receipts:** hide edit and delete from signed-out viewers ([#244](https://github.com/SherRao/Tab/issues/244)) ([e010480](https://github.com/SherRao/Tab/commit/e010480423c3934baf660c5386951ff761ad5e11))


### Documentation

* **openspec:** archive tab-settings and sync its specs ([#234](https://github.com/SherRao/Tab/issues/234)) ([ba1a003](https://github.com/SherRao/Tab/commit/ba1a003afda3b716ef4ef3f61d6e3103135a029d))
* **openspec:** bring the events spec's access rules up to date ([#246](https://github.com/SherRao/Tab/issues/246)) ([36c22cd](https://github.com/SherRao/Tab/commit/36c22cd0f28e4f9c1d206b33137506ee14b68670))
* **openspec:** propose in-app notifications ([#226](https://github.com/SherRao/Tab/issues/226)) ([571bf73](https://github.com/SherRao/Tab/commit/571bf73091a22745978130202b2ff670dc070142))

## [0.7.1](https://github.com/SherRao/Tab/compare/v0.7.0...v0.7.1) (2026-12-10)


### Bug Fixes

* **ui:** show that the header picture opens the account menu ([#232](https://github.com/SherRao/Tab/issues/232)) ([44b5db8](https://github.com/SherRao/Tab/commit/44b5db86ea30be04ece2dab04f5a3df494fb264e))

## [0.7.0](https://github.com/SherRao/Tab/compare/v0.6.2...v0.7.0) (2026-12-10)


### Features

* **ui:** add the app mark, a new-tab button and the account name to the header ([#223](https://github.com/SherRao/Tab/issues/223)) ([f698d47](https://github.com/SherRao/Tab/commit/f698d47f28af4bf4926ab3c5b6d09c516c52ddd9))


### Bug Fixes

* **ui:** use one site header at one width on every page ([#222](https://github.com/SherRao/Tab/issues/222)) ([9f934fd](https://github.com/SherRao/Tab/commit/9f934fd37588313530797bb6cda688c910f3f631))


### Documentation

* **openspec:** archive consolidate-line-item-shares and sync its spec ([#218](https://github.com/SherRao/Tab/issues/218)) ([7fca4b2](https://github.com/SherRao/Tab/commit/7fca4b2591a9f7d2fc0d7607e17653d0414b09c7))


### Styles

* **landing:** quiet the accent and unbox the hero action ([#219](https://github.com/SherRao/Tab/issues/219)) ([c9a9270](https://github.com/SherRao/Tab/commit/c9a927095417277ffa97fc24d65104af752d498b))
* **ui:** polish the app screens ([#221](https://github.com/SherRao/Tab/issues/221)) ([771b3de](https://github.com/SherRao/Tab/commit/771b3de088adb8b5f2da347268f95cf7ffda1b04))

## [0.6.2](https://github.com/SherRao/Tab/compare/v0.6.1...v0.6.2) (2026-12-10)


### Bug Fixes

* **db:** drop line_item_shares ([#208](https://github.com/SherRao/Tab/issues/208)) ([cfb1cbd](https://github.com/SherRao/Tab/commit/cfb1cbd0524f39569487570f1bca5c9d7a8df36b))

## [0.6.1](https://github.com/SherRao/Tab/compare/v0.6.0...v0.6.1) (2026-12-10)


### Bug Fixes

* **expenses:** store line-item assignments only in expense_shares ([#195](https://github.com/SherRao/Tab/issues/195)) ([0dbffad](https://github.com/SherRao/Tab/commit/0dbffad86f383d37e55efab00b5492ef051036fe))

## [0.6.0](https://github.com/SherRao/Tab/compare/v0.5.1...v0.6.0) (2026-12-10)


### Features

* **account:** add account page and profile pictures ([#211](https://github.com/SherRao/Tab/issues/211)) ([e10bb52](https://github.com/SherRao/Tab/commit/e10bb52dc5b3678a10030257753fe26ae5d1d78f))


### Documentation

* **openspec:** archive account-profile and sync its specs ([#213](https://github.com/SherRao/Tab/issues/213)) ([94d1fdb](https://github.com/SherRao/Tab/commit/94d1fdb3e6f9d219a9b264a85d9685d777dc9a54))


### Styles

* **ui:** quiet the chrome around the receipt look ([#214](https://github.com/SherRao/Tab/issues/214)) ([e16b735](https://github.com/SherRao/Tab/commit/e16b735c9e39b8b8337ac55797ad79d6349adbfd))

## [0.5.1](https://github.com/SherRao/Tab/compare/v0.5.0...v0.5.1) (2026-12-09)


### Continuous Integration

* **previews:** deploy previews on demand with a /preview comment ([#197](https://github.com/SherRao/Tab/issues/197)) ([3672fd4](https://github.com/SherRao/Tab/commit/3672fd48a1f6bd2b69629a155308f09eec520b7c))

## [0.5.0](https://github.com/SherRao/Tab/compare/v0.4.3...v0.5.0) (2026-12-09)


### Features

* **event:** add owner-only tab settings page ([#196](https://github.com/SherRao/Tab/issues/196)) ([970bcc0](https://github.com/SherRao/Tab/commit/970bcc007d029eea574fc8046e6d7505c7a8e0a0))
* **ui:** new t. app icon, link preview image, and web app manifest ([#192](https://github.com/SherRao/Tab/issues/192)) ([864c7d9](https://github.com/SherRao/Tab/commit/864c7d99c17d24861554f4d481f844d7aa622ee7))


### Documentation

* **openspec:** archive split-ux-redesign and optional-email-for-guests ([#193](https://github.com/SherRao/Tab/issues/193)) ([780c768](https://github.com/SherRao/Tab/commit/780c768d4d20e3e51a1e3ecf4923e40e99ce1cee))

## [0.4.3](https://github.com/SherRao/Tab/compare/v0.4.2...v0.4.3) (2026-12-08)


### Continuous Integration

* trigger auto-assign on pull_request instead of pull_request_target ([#190](https://github.com/SherRao/Tab/issues/190)) ([e1477b3](https://github.com/SherRao/Tab/commit/e1477b368e30ba981cd63c5fc9bfb8c5f7fbb87b))

## [0.4.2](https://github.com/SherRao/Tab/compare/v0.4.1...v0.4.2) (2026-12-08)


### Bug Fixes

* **ui:** let tailwind utilities override design-system classes ([#187](https://github.com/SherRao/Tab/issues/187)) ([99e4cb8](https://github.com/SherRao/Tab/commit/99e4cb89ceaa44d622c43f911c1919fb5eabe5a1))


### Code Refactoring

* **layout:** type app frame widths and fix agents note ([#188](https://github.com/SherRao/Tab/issues/188)) ([24002fa](https://github.com/SherRao/Tab/commit/24002fa0749a5bc9fc1605a55d6de4546388ae79))

## [0.4.1](https://github.com/SherRao/Tab/compare/v0.4.0...v0.4.1) (2026-12-08)


### Miscellaneous Chores

* **deps:** bump @types/node from 26.6.6 to 26.6.11 ([#184](https://github.com/SherRao/Tab/issues/184)) ([c47a8c1](https://github.com/SherRao/Tab/commit/c47a8c14a7483d5a9a302b4ae04bed699d25c063))
* **deps:** bump @types/react from 19.3.0 to 19.3.3 ([#181](https://github.com/SherRao/Tab/issues/181)) ([4cd4c10](https://github.com/SherRao/Tab/commit/4cd4c10525fca43410132567ff495052e07f5a66))
* **deps:** bump next from 16.4.6 to 16.5.0 ([#185](https://github.com/SherRao/Tab/issues/185)) ([252dd06](https://github.com/SherRao/Tab/commit/252dd06f685b5f43c935b6c838380492037fc6a4))
* **deps:** bump oxlint from 1.94.0 to 1.96.0 ([#183](https://github.com/SherRao/Tab/issues/183)) ([64a1367](https://github.com/SherRao/Tab/commit/64a13674eadd2247ef583d46112671ee9ec35e80))
* **deps:** bump resend from 6.41.0 to 6.42.0 ([#182](https://github.com/SherRao/Tab/issues/182)) ([44ba87c](https://github.com/SherRao/Tab/commit/44ba87c392b92ff6d82d5c81752a6c328a07e0d5))

## [0.4.0](https://github.com/SherRao/Tab/compare/v0.3.0...v0.4.0) (2026-12-08)


### Features

* **event:** add an optional date or date range to tabs ([#169](https://github.com/SherRao/Tab/issues/169)) ([241edf3](https://github.com/SherRao/Tab/commit/241edf38b5173c780a3aa45009fafd046279f256))
* **payments:** add per-event toggle for simplified payments ([#173](https://github.com/SherRao/Tab/issues/173)) ([c3b47b2](https://github.com/SherRao/Tab/commit/c3b47b27936f24609af50cd6fe8c340fc01aaea6))
* **payments:** let tab owners record payments for guests and received money ([#177](https://github.com/SherRao/Tab/issues/177)) ([113103d](https://github.com/SherRao/Tab/commit/113103d2faa5bbe54b6e29a9b28e75c61451dfba))


### Bug Fixes

* **event:** improve dashboard readability and chrome alignment ([#180](https://github.com/SherRao/Tab/issues/180)) ([bcb10ec](https://github.com/SherRao/Tab/commit/bcb10ecc63fcef5de6da19ef77dca6afc04f37be))


### Documentation

* **github:** add bug report and feature request issue templates ([#172](https://github.com/SherRao/Tab/issues/172)) ([ed1a55c](https://github.com/SherRao/Tab/commit/ed1a55cf83422dd0f21f069846e0793dc7052bbb))
* **openspec:** archive event-dates change ([#171](https://github.com/SherRao/Tab/issues/171)) ([d53d5be](https://github.com/SherRao/Tab/commit/d53d5bed201e30c8fef8abd707f29a928477499e))
* **openspec:** archive owner-recorded-payments and sync payments spec ([#178](https://github.com/SherRao/Tab/issues/178)) ([0bbc12a](https://github.com/SherRao/Tab/commit/0bbc12ac43a75e3ef6fdadb1971455aac55ba1d6))
* **openspec:** archive simplify-debts-toggle ([#175](https://github.com/SherRao/Tab/issues/175)) ([b06bb6f](https://github.com/SherRao/Tab/commit/b06bb6f4be57e449603559a00af362b2fa8daefe))


### Tests

* **db:** run integration tests in a fresh per-run test database ([#174](https://github.com/SherRao/Tab/issues/174)) ([6dcf3a1](https://github.com/SherRao/Tab/commit/6dcf3a19fb6450f46089d9ffb17fab436ca239ba))

## [0.3.0](https://github.com/SherRao/Tab/compare/v0.2.1...v0.3.0) (2026-12-07)


### Features

* **footer:** show the live release version ([#161](https://github.com/SherRao/Tab/issues/161)) ([a355ee9](https://github.com/SherRao/Tab/commit/a355ee94b2d6eb47347a63b6e9ca311e6b0d6ba8))


### Bug Fixes

* **auth:** fail loudly on missing app URL and surface email send failures ([#148](https://github.com/SherRao/Tab/issues/148)) ([470acbd](https://github.com/SherRao/Tab/commit/470acbdaa0b054c25b1bd0ab68d38dea61e707da))
* **content:** rewrite ui copy to drop ai-sounding phrasing ([#166](https://github.com/SherRao/Tab/issues/166)) ([57f918a](https://github.com/SherRao/Tab/commit/57f918a6397adff02c9d37645e9cde9dce246929))
* **db:** close migration client when migrate throws ([#149](https://github.com/SherRao/Tab/issues/149)) ([8ce325c](https://github.com/SherRao/Tab/commit/8ce325cfe7968ff2e339fc040851d93c6a6a4629))
* **expense:** share one split validator between editor and server ([#167](https://github.com/SherRao/Tab/issues/167)) ([1e283b7](https://github.com/SherRao/Tab/commit/1e283b7ca17d1f16c8fdcd453ea3b270477f3074))
* **expenses:** move add item button below line items ([#157](https://github.com/SherRao/Tab/issues/157)) ([0c5b146](https://github.com/SherRao/Tab/commit/0c5b1462f22ebdd0a25a42f51cdd648d6405b7ee))
* **receipts:** align edit and delete actions on receipt cards ([#156](https://github.com/SherRao/Tab/issues/156)) ([7ed09ab](https://github.com/SherRao/Tab/commit/7ed09ab6bba8e79e748f9bd92db2e0bb48197655))


### Documentation

* **agents:** document workflow, commits, openspec, and definition of done ([#165](https://github.com/SherRao/Tab/issues/165)) ([bdefc15](https://github.com/SherRao/Tab/commit/bdefc156becf7d7be0007aa2f028b0bc0d634287))
* **agents:** sync agent guide with auth, schema, and local dev workflow ([#168](https://github.com/SherRao/Tab/issues/168)) ([487e124](https://github.com/SherRao/Tab/commit/487e1243c5f966964b4c62c809e947258b21e453))
* list allowed conventional commit types ([#164](https://github.com/SherRao/Tab/issues/164)) ([6cbce51](https://github.com/SherRao/Tab/commit/6cbce51c764942f72681a0447c604777ec994ced))
* **readme:** refresh layout and fix stale setup details ([#163](https://github.com/SherRao/Tab/issues/163)) ([8d1b60a](https://github.com/SherRao/Tab/commit/8d1b60a1c1ae620356f8840ab15abdfac34a03a5))


### Code Refactoring

* **content:** centralize user-visible copy in src/content ([#150](https://github.com/SherRao/Tab/issues/150)) ([77ff9c4](https://github.com/SherRao/Tab/commit/77ff9c478d9b571b0836c3f1f6acac7114747f24))


### Miscellaneous Chores

* **deps:** bump @commitlint/cli from 21.2.4 to 21.3.0 ([#147](https://github.com/SherRao/Tab/issues/147)) ([63b98db](https://github.com/SherRao/Tab/commit/63b98db81e4b39ef66484ad66ee72118c83163c2))
* **deps:** bump @commitlint/config-conventional from 21.2.4 to 21.3.0 ([#146](https://github.com/SherRao/Tab/issues/146)) ([e927fa7](https://github.com/SherRao/Tab/commit/e927fa7a92346f1c4c2fcd3160a2bc0897d812b6))
* **deps:** bump cross-spawn from 7.0.6 to 7.1.2 ([#144](https://github.com/SherRao/Tab/issues/144)) ([f6d5b1d](https://github.com/SherRao/Tab/commit/f6d5b1d03794ce14433fce858dbb198cbc4589e5))
* **deps:** bump eslint-config-next from 16.4.6 to 16.5.0 ([#155](https://github.com/SherRao/Tab/issues/155)) ([7c0cc62](https://github.com/SherRao/Tab/commit/7c0cc624808e8c9861af833bb5bd078bd4b1e0ed))
* **deps:** bump lenis from 1.3.27 to 1.3.30 ([#154](https://github.com/SherRao/Tab/issues/154)) ([765f944](https://github.com/SherRao/Tab/commit/765f9442fba190274ffd2d0eef8b5f8ac173fe35))
* **deps:** bump oxfmt from 0.77.0 to 0.79.0 ([#139](https://github.com/SherRao/Tab/issues/139)) ([93664b1](https://github.com/SherRao/Tab/commit/93664b1bd1351a78b92bf0480b09c1f792eb71a3))
* **deps:** bump oxfmt from 0.79.0 to 0.81.0 ([#151](https://github.com/SherRao/Tab/issues/151)) ([83a7286](https://github.com/SherRao/Tab/commit/83a7286811797e00e8573d3be9e13db4681d33c9))
* **deps:** bump oxlint from 1.92.0 to 1.94.0 ([#138](https://github.com/SherRao/Tab/issues/138)) ([b5f7201](https://github.com/SherRao/Tab/commit/b5f7201a943032d8d8b87e793ab48167d9214cd9))
* **deps:** bump postgres from 4.1.0 to 4.1.1 ([#142](https://github.com/SherRao/Tab/issues/142)) ([979a2c8](https://github.com/SherRao/Tab/commit/979a2c8648cd9a1753b4cf7e9d84c28f676a0760))
* **deps:** bump postgres from 4.1.1 to 4.2.0 ([#153](https://github.com/SherRao/Tab/issues/153)) ([2479f72](https://github.com/SherRao/Tab/commit/2479f7241d23471f56d2283cf8d278c205382131))
* **deps:** bump resend from 6.37.0 to 6.39.0 ([#140](https://github.com/SherRao/Tab/issues/140)) ([a632675](https://github.com/SherRao/Tab/commit/a632675223ed0be6ab10a2ca36ef47286be8429e))
* **deps:** bump resend from 6.39.0 to 6.41.0 ([#152](https://github.com/SherRao/Tab/issues/152)) ([2bf8566](https://github.com/SherRao/Tab/commit/2bf856659ca65c1e8adb2ad19db3be159e1884e9))
* **deps:** bump vitest from 5.1.0 to 5.1.1 ([#141](https://github.com/SherRao/Tab/issues/141)) ([eae1b47](https://github.com/SherRao/Tab/commit/eae1b479ec619447647954f2affcaf0a8f98b068))
* **deps:** bump vitest from 5.1.1 to 5.1.2 ([#145](https://github.com/SherRao/Tab/issues/145)) ([0f29230](https://github.com/SherRao/Tab/commit/0f29230f3c3b1bafcb91168113cbccc3160c8c0c))
* **deps:** override vulnerable transitive minimatch, brace-expansion, esbuild ([#160](https://github.com/SherRao/Tab/issues/160)) ([12e0371](https://github.com/SherRao/Tab/commit/12e037131da2b7ff83ff9004b8c60e429e733781))


### Continuous Integration

* **format:** make the oxfmt check actually check ([#162](https://github.com/SherRao/Tab/issues/162)) ([3f8dd25](https://github.com/SherRao/Tab/commit/3f8dd25ccb166c8d3ad9008040b3f32d401481fd))
* restrict workflow GITHUB_TOKEN to read-only contents ([#159](https://github.com/SherRao/Tab/issues/159)) ([552cdc1](https://github.com/SherRao/Tab/commit/552cdc14fdce05e1ed841878c9d2bf6518794a5e))

## [0.2.1](https://github.com/SherRao/Tab/compare/v0.2.0...v0.2.1) (2026-11-21)


### Miscellaneous Chores

* **deps:** bump @tailwindcss/postcss from 4.3.3 to 4.3.5 ([#131](https://github.com/SherRao/Tab/issues/131)) ([5ae5cdf](https://github.com/SherRao/Tab/commit/5ae5cdfaf9e0e4660b4d012b95afff5c6aab3bb5))
* **deps:** bump dotenv from 18.0.8 to 18.0.9 ([#126](https://github.com/SherRao/Tab/issues/126)) ([eb0a663](https://github.com/SherRao/Tab/commit/eb0a663534661a9e7c29f4b499256572b4a6fae3))
* **deps:** bump dotenv from 18.0.9 to 18.0.10 ([#136](https://github.com/SherRao/Tab/issues/136)) ([ac7e83d](https://github.com/SherRao/Tab/commit/ac7e83dc1c0157106e9024d9d90d2ed1daf5fe90))
* **deps:** bump eslint-config-next from 16.4.3 to 16.4.6 ([#135](https://github.com/SherRao/Tab/issues/135)) ([0c0a5ed](https://github.com/SherRao/Tab/commit/0c0a5ed480a1092c9256b31ff828844e385df7b6))
* **deps:** bump next from 16.4.3 to 16.4.6 ([#137](https://github.com/SherRao/Tab/issues/137)) ([97d5484](https://github.com/SherRao/Tab/commit/97d548400ca62b2363f891aa1458360bd25e1863))
* **deps:** bump oxfmt from 0.73.0 to 0.75.0 ([#125](https://github.com/SherRao/Tab/issues/125)) ([2a2e06c](https://github.com/SherRao/Tab/commit/2a2e06c1a2d2739b0d2d6b1892b48fa41f23edf8))
* **deps:** bump oxfmt from 0.75.0 to 0.77.0 ([#130](https://github.com/SherRao/Tab/issues/130)) ([8d815f8](https://github.com/SherRao/Tab/commit/8d815f883252d1e3585b45c292cf9ec87d6e15f1))
* **deps:** bump oxlint from 1.87.0 to 1.92.0 ([#127](https://github.com/SherRao/Tab/issues/127)) ([1442f39](https://github.com/SherRao/Tab/commit/1442f39c4187c0c40be0c44b415b77580a959338))
* **deps:** bump postgres from 3.4.9 to 4.0.0 ([#124](https://github.com/SherRao/Tab/issues/124)) ([94d51bb](https://github.com/SherRao/Tab/commit/94d51bbcbc30a29d7f2e8a8c45b65b58873edf13))
* **deps:** bump postgres from 4.0.0 to 4.1.0 ([#129](https://github.com/SherRao/Tab/issues/129)) ([cf861a1](https://github.com/SherRao/Tab/commit/cf861a10a6931845a1da29c6c8b91e6abb668f8d))
* **deps:** bump react-dom from 19.3.0 to 19.3.1 ([#123](https://github.com/SherRao/Tab/issues/123)) ([33f21c0](https://github.com/SherRao/Tab/commit/33f21c01c5285a791cc04edfa66776949a988c9f))
* **deps:** bump tailwindcss from 4.3.3 to 4.3.5 ([#133](https://github.com/SherRao/Tab/issues/133)) ([85e5a20](https://github.com/SherRao/Tab/commit/85e5a20eda44cf2bbab74358e30f9c62992f1da4))
* **deps:** bump vitest from 5.0.5 to 5.1.0 ([#134](https://github.com/SherRao/Tab/issues/134)) ([fc8d1dd](https://github.com/SherRao/Tab/commit/fc8d1dda5b4a3f3ee547c63cf4718d1bd83eb913))

## [0.2.0](https://github.com/SherRao/Tab/compare/v0.1.0...v0.2.0) (2026-11-04)


### Features

* auto-start Docker Desktop if not running ([6fce088](https://github.com/SherRao/Tab/commit/6fce0886187b2304ac8a976fdfb7740701128954))
* auto-start PostgreSQL via Docker for local dev ([dcaf527](https://github.com/SherRao/Tab/commit/dcaf52767625da64617b24a42055c4e260837ac3))
* auto-start PostgreSQL via Docker for local dev ([ba8ea51](https://github.com/SherRao/Tab/commit/ba8ea51078fe326e87ee674359a6b18ec94572d4))


### Miscellaneous Chores

* **deps-dev:** bump oxfmt from 0.68.0 to 0.73.0 ([b70c5a6](https://github.com/SherRao/Tab/commit/b70c5a6e51dc4c7f72abf2a836466fe702a6b2bb))
* **deps:** bump @commitlint/cli from 21.2.3 to 21.2.4 ([#119](https://github.com/SherRao/Tab/issues/119)) ([e268e4f](https://github.com/SherRao/Tab/commit/e268e4f1b4e1e21fb7e65237675c012bddf1d028))
* **deps:** bump @commitlint/config-conventional from 21.2.3 to 21.2.4 ([6f29ae5](https://github.com/SherRao/Tab/commit/6f29ae58cef143afaf745a7949c1433f7c1cedc4))
* **deps:** bump @commitlint/config-conventional from 21.2.3 to 21.2.4 ([69891ea](https://github.com/SherRao/Tab/commit/69891ea914f75a945ca801abba9238386b268c6c))
* **deps:** bump @types/node from 26.6.2 to 26.6.6 ([#121](https://github.com/SherRao/Tab/issues/121)) ([8365944](https://github.com/SherRao/Tab/commit/83659447c40cabd9aa7f676da1a759129e9e591b))
* **deps:** bump eslint-config-next from 16.3.5 to 16.4.3 ([eb4d7fb](https://github.com/SherRao/Tab/commit/eb4d7fb47a4e14998a35bb48dbd829f76de49919))
* **deps:** bump eslint-config-next from 16.3.5 to 16.4.3 ([770e035](https://github.com/SherRao/Tab/commit/770e03501b2ad3a5e82bc753af220544e1971b4b))
* **deps:** bump fast-uri from 3.1.8 to 3.1.9 ([7a0cce6](https://github.com/SherRao/Tab/commit/7a0cce6e6cb5d9c05a3c48a920d35ecd37a2dd47))
* **deps:** bump lenis from 1.3.26 to 1.3.27 ([3f297d0](https://github.com/SherRao/Tab/commit/3f297d0dfdd2b4529dba139bc16c32304ce9f35a))
* **deps:** bump lenis from 1.3.26 to 1.3.27 ([cbffe95](https://github.com/SherRao/Tab/commit/cbffe951ff29c07e653405fceb87522a8b9fe6ad))
* **deps:** bump next from 16.4.2 to 16.4.3 ([#118](https://github.com/SherRao/Tab/issues/118)) ([4bd4c1b](https://github.com/SherRao/Tab/commit/4bd4c1bf7f9b01a63be0f900ed84bd4bfd0eaab2))
* **deps:** bump react from 19.3.0 to 19.3.1 ([ea2ac37](https://github.com/SherRao/Tab/commit/ea2ac376cd10f7ef2a7948dd18e5d36ba9f6d1bd))
* **deps:** bump react from 19.3.0 to 19.3.1 ([29adffb](https://github.com/SherRao/Tab/commit/29adffb607cdaa41da0955c85e74496b948af62b))
* **deps:** bump resend from 6.28.1 to 6.37.0 ([#120](https://github.com/SherRao/Tab/issues/120)) ([25117be](https://github.com/SherRao/Tab/commit/25117bef17f1a108300214234f205c90812390fe))
* **deps:** bump vite from 8.2.2 to 8.3.5 ([e8a4da9](https://github.com/SherRao/Tab/commit/e8a4da9836007ff0aa235e22ea1d1e9ae44316d3))
* **deps:** bump vite from 8.2.2 to 8.3.5 ([909e109](https://github.com/SherRao/Tab/commit/909e10981a09c5b1ea22e63752efe36152e4d8b3))


### Continuous Integration

* add release-please and conventional Dependabot prefixes ([1dc437e](https://github.com/SherRao/Tab/commit/1dc437eeba243c77d08812ca525c66803d23ec1b))
* add release-please and conventional Dependabot prefixes ([d820842](https://github.com/SherRao/Tab/commit/d820842b2247e2a23f43bcba2ad10d04ef9e00dd))
* **deps:** bump actions/checkout from 4 to 7 ([0ac7ba8](https://github.com/SherRao/Tab/commit/0ac7ba8e51f7d8f2eafca42b59f9c958714369fa))
* **deps:** bump actions/checkout from 4 to 7 ([bc5d367](https://github.com/SherRao/Tab/commit/bc5d367fc318456b9dc9e77c26a79b36a783de2c))
* **deps:** bump actions/setup-node from 4 to 7 ([7e59f20](https://github.com/SherRao/Tab/commit/7e59f208f31a0fd55dbc9dd85c7fa280b01dadfe))
* **deps:** bump actions/setup-node from 4 to 7 ([864abd6](https://github.com/SherRao/Tab/commit/864abd6caf26c59d8ec13d6acb4de35284a0d325))
* merge releases into live ([e747a8e](https://github.com/SherRao/Tab/commit/e747a8e548a0d6de670acbe7cd22a4057c92a9e6))
