# Error Bars - video storyboard

This is the plan written before the site went live.
The published video, https://youtu.be/n2qRctsvb80 , follows a later version of it: designed cards instead of generated stills, the settings chosen before the Bucknell example, a panel that runs the test suite, and a narration voice made with ElevenLabs text to speech.

Target length about 2 minutes 15 seconds (the hackathon asks for 2 to 5 minutes), at most 300 spoken words.
Product panels are screen recordings of the production build at 1440 by 900 with the system set to normal motion; every screen state named below is reachable from the live site.
Human panels are stills to generate; they show a scenario, and panel 1 says so on screen.

| # | Time | On screen | Narration |
|---|---|---|---|
| 1 | 0:00-0:14 | Still to generate: a first-year student at a lab bench at night, a pendulum on a stand, a marked lab report with a red note in the margin. Caption: "Maya is a scenario, not a real student." | Maya is in her first year of physics. Every week her pendulum report comes back with the same note: uncertainty not propagated, too many significant figures. |
| 2 | 0:14-0:30 | Still to generate: a phone calculator next to a handout showing the formula g equals 4 pi squared L over T squared. Overlay text: "9.765591 ± 0.1420". | The easy fix is to copy the rule from the handout into a calculator. It fails quietly. She drops the factor of two that T squared puts on the period, and quotes seven digits. |
| 3 | 0:30-0:44 | Live site, hero at the top: headline "Hand in error bars you can defend", the painted indigo panel with the live product, "20 swings timed" selected, "The two agree." | Error Bars runs in the browser. No account, no server, no AI model. Type the formula and the measurements, and it does the rest. |
| 4 | 0:44-1:08 | Calculator section. Click "Bucknell Appendix A: pendulum". Set Significant figures to "Always 2". Zoom on the answer "g = 9.77 ± 0.22 m/s²" and the source line with Bucknell's published answer. | First proof. This is the worked pendulum from Bucknell's lab handout. Error Bars gets nine point seven seven, plus or minus zero point two two, exactly the answer the handout prints. |
| 5 | 1:08-1:28 | Scroll to "The working": the two rows for ∂g/∂L and ∂g/∂T with −8π²L/T³, the share bars at 21% and 79%, and the square-root line. Then click "Copy the working for my report" and show "Copied." | Every term is written out the way a careful student would: each derivative, times its uncertainty, added in quadrature. The period gives seventy-nine percent of the variance. The whole working copies into the report. |
| 6 | 1:28-1:52 | Click "Pendulum, one swing timed by hand". The two answers side by side: "g = 10 ± 3 m/s²" by derivatives, "g = 11 ± 4 m/s²" by simulation, the red "These two disagree." panel with its reasons, the histogram filling in with its long right tail against the curve. | Second proof. Time one swing by hand and the shortcut breaks. The simulation runs the experiment a hundred thousand times, seeded so anyone can repeat it. Its spread is twenty-five percent wider and lopsided, so the page says these two disagree, and why. |
| 7 | 1:52-2:05 | Scroll to "What this assumes" and "When the two are said to disagree". | The limits are on the page. Inputs are independent and normally distributed, units are only labels, and the rule for disagreement is written out in plain words. |
| 8 | 2:05-2:15 | The accent band "Check your next lab before you hand it in", then the URL bananatruck.github.io/error-bars. | Maya times twenty swings instead. Error Bars: check your next lab before you hand it in. |

Spoken words: 235, counted with `grep '^| [0-9]' submission/VIDEO_SCRIPT.md | awk -F'|' '{print $5}' | wc -w`.
