# GitHub Project #7 - Usage Guide
## Weekly Iteration Workflow

**Project URL:** https://github.com/users/KooshaPari/projects/7

---

## 🎯 Project Structure Overview

Your GitHub Project is now organized by **weekly iterations** with clear ownership and integration points.

### Current Organization:
- **34 base tasks** organized by week (Days 1-30)
- **5 weekly integration milestones** (end of each week)
- **4 stretch goals** (P2 priority, if time permits)
- **Clear assignments:** @jrpii (Data/Infra) + @kooshapari (ML/AI)

---

## 📅 Weekly Iteration Breakdown

### **Week 1: Foundation** (Days 1-7)
**James's Focus:** Data collection pipeline (50 threads)
**Koosha's Focus:** LLM client + basic flame war detector
**Integration Point:** Shared database with labeled threads

### **Week 2: Scale + Intelligence** (Days 8-14)
**James's Focus:** Scale to 200 threads + API layer
**Koosha's Focus:** Ensemble detector + emotion classifier
**Integration Point:** API → Detection → Emotion pipeline working

### **Week 3: Mediation Engine** (Days 15-21)
**James's Focus:** Context service + API optimization
**Koosha's Focus:** Judgment + steering strategies
**Integration Point:** End-to-end mediation working

### **Week 4: Evaluation + Dashboard** (Days 22-28)
**James's Focus:** Simulation infrastructure + dashboard data
**Koosha's Focus:** LLM judges + user simulator + dashboard analysis
**Integration Point:** Complete system demo-ready

### **Week 5: Polish + Delivery** (Days 29-30)
**Both:** Testing, documentation, presentation, final delivery

---

## 🔧 How to Use GitHub Projects

### **1. Daily Workflow**

**Morning Routine (5 min):**
```
1. Open project board: https://github.com/users/KooshaPari/projects/7
2. Filter by your username (@jrpii or @kooshapari)
3. Check today's tasks (refer to day number in task description)
4. Move relevant tasks to "In Progress"
```

**During Work:**
```
1. Update task status as you make progress
2. Add notes/comments on tasks with learnings or blockers
3. Link PRs to tasks when you submit code
4. Flag blockers with "BLOCKED" label
```

**End of Day (5 min):**
```
1. Move completed tasks to "Done"
2. Add notes on partial progress
3. Identify tomorrow's tasks
4. Update any blockers or dependencies
```

### **2. Task Filtering & Views**

**Recommended Views to Create:**

**View 1: "My Current Week"**
- Filter: Assignee = You + Week = Current
- Sort: Priority (P0 first)
- Shows: Only your tasks for this week

**View 2: "Integration Tasks"**
- Filter: Title contains "[Integration]" or "[Demo]"
- Sort: Week
- Shows: Tasks requiring both team members

**View 3: "Blocked Items"**
- Filter: Label = "BLOCKED"
- Sort: Priority
- Shows: Items waiting on dependencies

**View 4: "Timeline Overview"**
- Group by: Week
- Sort: Priority then Owner
- Shows: Full project timeline

### **3. Creating Views in GitHub Projects**

1. Go to your project: https://github.com/users/KooshaPari/projects/7
2. Click "+ New view" in the tab bar
3. Choose "Table" or "Board" layout
4. Click "Filter" to add conditions
5. Click "Group by" or "Sort" to organize
6. Save view with descriptive name

---

## 🏷️ Label System

### **Priority Labels:**
- **P0** - Must have for current week (critical path)
- **P1** - Should have (important but can slip slightly)
- **P2** - Nice to have (stretch goals)

### **Status Labels:**
- **Todo** - Not started
- **In Progress** - Currently working on
- **Done** - Completed and validated

### **Custom Labels to Add:**
- **BLOCKED** - Waiting on dependency (add this manually when needed)
- **HELP-NEEDED** - Stuck, need assistance
- **CRITICAL** - Blocking next week's work
- **BUG** - Issue discovered
- **RESEARCH** - Needs investigation

### **How to Add Labels:**
1. Open a task
2. Click "..." menu
3. Select "Edit details"
4. Add labels in the metadata panel

---

## 👥 Team Collaboration Patterns

### **Daily 15-Min Sync**

**Template:**
```
@jrpii update:
- Yesterday: [what you completed]
- Today: [what you're working on]
- Blockers: [any issues]

@kooshapari update:
- Yesterday: [what you completed]
- Today: [what you're working on]
- Blockers: [any issues]

Quick decisions: [anything needing immediate discussion]
```

**Using GitHub Projects during sync:**
- Pull up "Blocked Items" view
- Review integration tasks together
- Adjust priorities if needed
- Update dependencies

### **Friday Integration (1-2 hours)**

**Checklist:**
```
1. [ ] Review week's completed tasks
2. [ ] Test integration points together
3. [ ] Run joint demo
4. [ ] Document any issues discovered
5. [ ] Plan next week's priorities
6. [ ] Update project board for next week
```

**Using GitHub Projects:**
- Move to "[WEEK X] Integration Point" task
- Check off success criteria as you validate
- Add notes on integration results
- Create new tasks if gaps discovered

### **Handling Blockers**

**When You're Blocked:**
1. Add "BLOCKED" label to task
2. Add note explaining blocker and dependency
3. Tag the person who can unblock (@jrpii or @kooshapari)
4. Move to different task if possible
5. Mention in daily sync

**Example Note:**
```
⛔ BLOCKED: Waiting for @jrpii's /threads API endpoint
- Need: GET /threads?has_flame_war=true
- For: Running detector on labeled dataset
- ETA: @jrpii says Day 12
- Workaround: Using local JSON export for now
```

---

## 📝 Task Note Templates

### **Progress Update:**
```
✅ Progress Update (Day X):
- Completed: [specific achievement]
- Current status: [X% done]
- Next step: [what's next]
- ETA: [when you'll finish]
```

### **Technical Decision:**
```
🔧 Decision Made:
- Question: [what was decided]
- Options considered: [A, B, C]
- Chosen: [X because Y]
- Impact: [how this affects other tasks]
```

### **Results/Findings:**
```
📊 Results:
- Metric: [what was measured]
- Result: [the outcome]
- Analysis: [what this means]
- Next action: [based on results]
```

### **Blocker:**
```
⛔ BLOCKER:
- Issue: [what's blocking]
- Dependency: [@person or external]
- Workaround: [if any]
- Impact: [what's affected]
```

---

## 🔗 Linking & Dependencies

### **Linking Pull Requests:**
When you submit a PR:
```
1. In PR description, add:
   "Closes #[task-number]"
   or
   "Relates to #[task-number]"

2. In GitHub Projects:
   - Open the task
   - Scroll to "Linked pull requests"
   - Add your PR
```

### **Tracking Dependencies:**
Add to task notes:
```
Dependencies:
- ⏳ Waiting for: @jrpii's task #123 (API endpoint)
- ✅ Complete: @kooshapari's task #456 (LLM client)
- ⚠️ Risk: External API might have rate limits
```

### **Subtasks:**
For complex tasks, add subtasks in notes:
```
Task breakdown:
- [ ] Subtask 1: Design schema (2h)
- [ ] Subtask 2: Implement CRUD (4h)
- [ ] Subtask 3: Add tests (2h)
- [ ] Subtask 4: Integration (1h)

Total estimate: 9h
```

---

## 📊 Metrics to Track

### **Weekly Velocity:**
Track how many tasks you complete per week:
- Week 1: X tasks completed
- Week 2: Y tasks completed
- Adjust estimates based on actual velocity

### **Blocker Time:**
How long tasks are blocked:
- Task #123: Blocked for 2 days
- Root cause: Waiting for external API
- Mitigation: Start with mock data earlier

### **Integration Success:**
Friday integration results:
- ✅ Passed: X/Y integration tests
- ⚠️ Issues: [list any problems]
- 📝 Action items: [follow-up tasks]

### **Add metrics to weekly milestones:**
```
Week 2 Results:
- Tasks completed: 12/14 (86%)
- Blockers: 2 (API rate limit, GPU access)
- Integration: ✅ All tests passed
- Next week risk: None identified
```

---

## 🎨 Customization Guide

### **Add Custom Fields:**

1. **Week Field** (most important):
   - Type: Single select
   - Options: Week 1, Week 2, Week 3, Week 4, Week 5
   - Why: Filter by current week

2. **Owner Field**:
   - Type: Single select
   - Options: @jrpii, @kooshapari, Both
   - Why: Quick assignment clarity

3. **Dependencies Field**:
   - Type: Text
   - Why: Track what you're waiting for

4. **Estimated Hours**:
   - Type: Number
   - Why: Track time estimates vs actuals

5. **Actual Hours**:
   - Type: Number
   - Why: Compare estimates to reality

### **How to Add Fields:**
```
1. Go to project settings (gear icon)
2. Click "Fields"
3. Click "+ New field"
4. Choose type and add options
5. Apply to existing tasks
```

### **Set Up Automation:**

GitHub Projects can auto-update tasks:

1. **Auto-close on PR merge:**
   - When PR merged → Move task to Done

2. **Auto-assign based on prefix:**
   - [Data] tasks → @jrpii
   - [Detection/Emotion/Mediation] → @kooshapari
   - [Integration] → Both

3. **Auto-label based on title:**
   - Contains "BLOCKED" → Add BLOCKED label
   - Contains "WEEK 1" → Set Week field to Week 1

**To set up:**
1. Go to project settings
2. Click "Workflows"
3. Enable built-in workflows or create custom ones

---

## 🚦 Weekly Checklist

### **Monday Morning (Week Start):**
- [ ] Review last week's integration results
- [ ] Check this week's assigned tasks
- [ ] Move Week X tasks to "Todo"
- [ ] Identify any potential blockers early
- [ ] Sync with partner on weekly goals

### **Wednesday (Mid-Week Check):**
- [ ] Review progress (on track?)
- [ ] Address any blockers
- [ ] Adjust if falling behind
- [ ] Prepare for Friday integration

### **Friday Afternoon (Week End):**
- [ ] Complete integration testing
- [ ] Run joint demo
- [ ] Update all task statuses
- [ ] Document week's learnings
- [ ] Plan next week together

### **Daily:**
- [ ] Morning: Check today's tasks
- [ ] 15-min sync with partner
- [ ] Update task status throughout day
- [ ] EOD: Notes on progress/blockers

---

## 📈 Success Indicators

**Healthy Project Board:**
- ✅ Most tasks have recent notes/updates
- ✅ Blocked tasks have clear dependencies
- ✅ Weekly integration tasks completed on Fridays
- ✅ Both team members actively updating
- ✅ Priorities clear (P0 tasks in progress)

**Red Flags:**
- ⚠️ Tasks stuck in "In Progress" for >3 days
- ⚠️ Multiple BLOCKED tasks with no resolution
- ⚠️ Integration milestones missed
- ⚠️ One person doing all updates
- ⚠️ No notes on tasks (communication gap)

---

## 🔍 Quick Reference Commands

### **View Your Tasks:**
```bash
# In terminal (if gh CLI installed)
gh project item-list 7 --owner KooshaPari --format json | \
  jq -r '.items[] | select(.assignees[] | contains("YOUR_USERNAME")) | .content.title'
```

### **Check Current Week Tasks:**
```bash
# Filter by week in UI
# Or use saved view "My Current Week"
```

### **Find Blocked Items:**
```bash
# Use "Blocked Items" view
# Or search: label:BLOCKED
```

---

## 💡 Tips & Best Practices

### **For James (@jrpii):**
1. **Early data sharing:** Export clean data as soon as possible (even if just 10 threads) so Koosha can start experimenting
2. **API-first:** Build API endpoints early so Koosha can integrate without waiting for full features
3. **Document schema:** Keep data schema docs updated as Koosha needs to know the structure
4. **Flag API changes:** If you change API response format, immediately notify Koosha

### **For Koosha (@kooshapari):**
1. **Mock data:** Create mock data to test with while waiting for real data from James
2. **Share prompts:** Keep prompt library updated so James can understand your approach
3. **Report costs:** Track API spending daily and flag if approaching budget
4. **Model experiments:** Document what models/prompts you tried and results

### **For Both:**
1. **Over-communicate:** Better to share too much than too little
2. **Demo early:** Don't wait for perfect - show rough versions on Wednesday
3. **Parallel work:** Structure tasks so you're rarely blocked by each other
4. **Integration first:** Test integration points before building more features
5. **Document decisions:** Major technical decisions go in task notes

---

## 📞 When Things Go Wrong

### **Behind Schedule:**
1. Update task estimates
2. Identify critical path tasks
3. Defer stretch goals (P2)
4. Ask for help early
5. Adjust next week's scope

### **Integration Fails:**
1. Don't panic - this is normal
2. Debug together in Friday session
3. Create tasks for fixes
4. Test smaller pieces
5. Document what broke and why

### **Disagreement on Approach:**
1. Document both options in task notes
2. List pros/cons of each
3. Make time-boxed decision (don't overthink)
4. Move forward and iterate
5. Can always change later if needed

### **External Blocker (API down, etc.):**
1. Add BLOCKED label with explanation
2. Identify workaround if possible
3. Work on independent tasks
4. Set check-in time to retry
5. Escalate if blocker lasts >1 day

---

## ✅ Current Status

**As of now, your project has:**
- ✅ 34 base tasks organized by week
- ✅ 5 weekly integration milestones
- ✅ 4 stretch goals (P2 priority)
- ✅ Clear assignments (@jrpii, @kooshapari)
- ✅ Alignment guide created

**Next steps:**
1. Both team members review project board
2. Create custom views (My Current Week, etc.)
3. Add custom fields (Week, Owner)
4. Start Week 1 tasks
5. First daily sync to align

**You're ready to begin implementation!** 🚀

---

**Document maintained by:** Both team members
**Last updated:** Day 0 (Pre-implementation)
**Next review:** End of Week 1
