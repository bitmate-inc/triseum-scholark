- make instution sort of like workspace with select dropdown which sets
context for library

- change section finder, first default to institution of latest played game, 
then offer option to find other institution via institution search

+ move course type from section to course
+ section must have a course


# instructor

+ in instructor portal, make list of games flat with 
naming being combination of instituiotn course section game
- arizona state to se export for canvas lms, ask karen
+ add dummy export lms button


# admin

+ add view in section game detail showing all users in it
+ institution paid listing - add price for imcluded licences and price per additional licence
+ change licence duration to explicit end date, leave duration as optional
+ add "supportedUntil" date to game versiom
+ add option to generate one acqusition code in section game listing
- add option to create invite link for section for instructor, with acquisition code



###### 

Change grading configuration
 - add configuratio how much points each level is worth (in instructor portal)
 - add optional mapping from point range to letter grade
 - add optional mapping from point range to pass/fail

Change progress/grade preview
 - add progress view to student portal with live grade/status
 - add distinct emphasis for when grade is "live", as in student is still playing
   from FINAL grade

Improve game structure mapping in admin
 - add mapping that tells how game specific event/data is mappedt to game progress scores/metrics (currently this is hardcoded as special handler for current Mecenas game)

 Remove powerscore leaderboard

 Think about some sort of game progress statiscs for display to an instructor so it can give better insight to how the studenst fare in game progress.

 Enable editing of listings, but add note telling that editing price so far is ok but needs to be paid attention to and taken into account when scholark is hooked to a billing/booking system.
 - take care about how the editted listing is linked to acquistion so that existing acquisitions are note affected by the change

Regarding 'supportedUntil'
 - make sure games cannot be acquired after the support ends
   - do not allow an admin to assign an unsupported game to a section
 - make sure games cannot be played after the support ends
   - do not change licence exp date, but use supportedUntil when game play is initiated to check if game can played or not

On a assigned section game admin
 - improve overall UI
 - improve user list view
 - add option to extend a licence for a user(s)

On game section assignment admin
 - add note that option to generate one acquistion code here is only visible if listing is institution paid
 - add list of assigned aquisition codes

On acqustion code admin
 - add note that only institution paid listings are visible in listing list, or message saying not institution paid listing found
 - do not obfuscate the code, show complete code

On instructor portal, on section game page
 - add list of available acquistion codes, for each show how many times it was used
 - add button to copy link to the acquistion page for the game
   - student paid vs institution paid (acquisition code based)

Think of how to ease up the process of providing link for studenst where they can directly land to a page for acquisition of a section game listing and acuqire the game
 - ex. link /redeem/:sectionGameId?code=C6F721-8BD98F-CBBF95-5D2C6E


 ######

 Check with jake how and if new engine handles sublevel structure and how are events triggered for sublevels, esepcially on last sublevel complete and whole level complete.

 NOTE: there might be a case when completing last subevel does not automatically complete the level above, ex. there might be a quiz after last sublevel which is required to clear a top level.

 Show unsupported games at the end of the lists (instructor portal).

 Note for future: from instructor page, send invite (acquisition) link via email. Note the security aspects of that feature. 

 Turn instructor game stats to a line graph.

 Improve mapping that tells how game specific event/data is mappedt to game progress scores/metrics - make ui better and user friendly. No JSON.

 Change progress/grade preview for students, improve visuals and add detailed viw in modal.

 