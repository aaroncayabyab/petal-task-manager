@AGENTS.md

# Task Manager

## Overview

This is a standalone product that acts as a all-in-one task manager.
It should support kanban boards and a general/scratchpad TODO list as well as a brief summary homepage that covers the remaining items of the day and update accordingly as items are checked off in the TODO list or kanban tasks are moved to done.

## Features
- Homepage; brief summary that covers things to do for the day
  - it covers tasks from kanban board that are due today
  - it covers items from the TODO list that are still open
  - any tasks in kanban board moved to done should no longer show up
  - any items that are checked off in todo list should be done
  - homepage should also have an animated background with the message "Good morning, {name}" at the very top and message should update accordingly along with background to represent time of the day. Consider 3-4 states (morning, afternoon, evening, night) and should be "cute, adorable", we will update this as we go
- TODO List
  - simple todo checklist list to add, remove, edit, check off items. Any items still open should carry over to the next day
  - Items that are marked done should be archived and no longer show up, but there should be an option to see previously finished items. 
  - there should be a place where user can see archived items
- Kanban board
  - standard kanban board with editable columns starting with "Not Started", "In Progress", "Done"
  - when tasks are marked done, they should be moved to archived after 24 hours of sitting in the done column
  - tasks should have title, description, due date, and ability to attach files. Tasks should be editable, deletable
  - Kanban board should support drag and drop
- Settings pane
  - ability to change standard settings in the page including color themes (should be extensible but start simple for now)
  - ability to have light mode/dark mode
  - ability to update name that will be used to greet the user in homepage

## Technical design

The entire project should be packaged into a Docker container.  
The backend should be in backend/ and be a uv project, using FastAPI.  
The frontend should be in frontend/ and use Next.js
The database should use SQLLite

Scripts in scripts/ for:
```bash
scripts/start.sh # start
scripts/stop.sh # stop

scripts/package.sh # package to an executable application
```

Backend available at http://localhost:8000




## End Goal
The end goal should be an executable application for this Task Manager for MacOS.




