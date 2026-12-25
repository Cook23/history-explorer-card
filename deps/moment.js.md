# moment.js

## Links
https://cdnjs.cloudflare.com/ajax/libs/moment.js/2.18.1/moment.min.js
Website: http://momentjs.com/?
Source: https://github.com/moment/moment/

## Version
Version 2.18.1 [2017-03-21]
Latest: 2.30.1 [2023-12-27]

## Changes
Comparing to source at: https://raw.githubusercontent.com/moment/moment/2.18.1/moment.js
- The moment library registered at `window.HXLocal_moment`, rather than `window.moment`: avoids overlaps with other versions of the moment library on the page.
- `startOf` (`hour`, `minute`, `second`): taken off the time itself, as moment 2.24 does — 2.18.1 set the local time, an hour too early in the night the clocks go back.