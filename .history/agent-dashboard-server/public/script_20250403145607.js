document.addEventListener("DOMContentLoaded", () => {
	const agentList = document.getElementById("agent-list");
	const threadList = document.getElementById("thread-list");
	const workflowList = document.getElementById("workflow-list");
	const projectList = document.getElementById("project-list");
	const goalList = document.getElementById("goal-list");
	const messageView = document.getElementById("message-view");
	const messagesTitle = document.getElementById("messages-title");
	const broadcastContent = document.getElementById("broadcast-content");
	const broadcastUrgent = document.getElementById("broadcast-urgent"); // Get checkbox
	const sendBroadcastBtn = document.getElementById("send-broadcast-btn");
	const broadcastStatus = document.getElementById("broadcast-status");
	const cyContainer = document.getElementById("cy-agent-graph"); // Original agent graph
	const cyWorkflowContainer = document.getElementById("cy-workflow-graph");
	const workflowStepDetailsContainer = document.getElementById(
		"workflow-step-details"
	);
	const cyInteractionContainer = document.getElementById(
		"cy-interaction-graph"
	); // Interaction graph container

	// Start Project Panel Elements
	const startProjectNameInput = document.getElementById("setup-project-name");
	const startProjectDescInput = document.getElementById("setup-project-desc");
	const startMethodologyInput = document.getElementById("setup-methodology");
	const startTeamStructureInput = document.getElementById(
		"setup-team-structure"
	);
	const startProjectBtn = document.getElementById("start-project-btn");
	const startProjectStatusDiv = document.getElementById("start-project-status");

	let currentData = {
		agents: [],
		threads: {},
		workflows: {},
		projects: {},
		goals: {},
		interactions: [], // Initialize interactions
	};
	let selectedThreadId = null;
	let selectedWorkflowId = null;
	let cy = null; // Original agent graph instance
	let cyInteraction = null; // Interaction graph instance
	let cyWorkflow = null; // Workflow graph instance
	let tooltip = null; // Shared tooltip element
	const API_ENDPOINT = "/api/dashboard-data";
	const BROADCAST_ENDPOINT = "/api/broadcast";
	const START_PROJECT_ENDPOINT = "/api/start-project";

	// --- Data Fetching and Rendering ---
	async function fetchData() {
		try {
			const response = await fetch(API_ENDPOINT);
			if (!response.ok) {
				throw new Error(`HTTP error! status: ${response.status}`);
			}
			currentData = await response.json();
			renderDashboard();
		} catch (error) {
			console.error("Error fetching dashboard data:", error);
			// Simplified error display
			if (agentList) agentList.innerHTML = `<li>Error loading agents.</li>`;
			if (threadList) threadList.innerHTML = `<li>Error loading threads.</li>`;
			if (workflowList) workflowList.innerHTML = `<li>Error loading workflows.</li>`;
			if (projectList) projectList.innerHTML = `<li>Error loading projects.</li>`;
			if (goalList) goalList.innerHTML = `<li>Error loading goals.</li>`;
			if (messageView) messageView.innerHTML = `<p>Error loading data.</p>`;
		}
	}

	function renderDashboard() {
		renderAgentList();
		renderThreadList();
		renderWorkflowList();
		renderProjectList();
		renderGoalList();
		renderMessageView();
		renderAgentGraph(); // Keep original graph
		renderWorkflowGraph();
		renderWorkflowDetails();
		renderInteractionGraph(
			currentData.agents || [],
			currentData.interactions || []
		); // Call interaction graph render
	}

    function renderWorkflowList() {
        const workflowListEl = document.getElementById('workflow-list');
        if (!workflowListEl) return;

        workflowListEl.innerHTML = ''; // Clear existing list
        console.log("Rendering workflow list...");

        if (currentData && typeof currentData.workflows === 'object' && currentData.workflows !== null) {
            const workflows = Object.values(currentData.workflows);
            if (workflows.length === 0) {
                workflowListEl.innerHTML = "<li>No workflows defined yet.</li>";
                return;
            }

            workflows.forEach(workflow => {
                if (!workflow || !workflow.id) return; // Skip invalid workflow data

                const li = document.createElement('li');
                li.textContent = `Workflow: ${workflow.name || workflow.id} (${workflow.status || 'N/A'})`;

                li.dataset.workflowId = workflow.id; // Store workflow ID
                li.style.cursor = 'pointer';
                li.addEventListener('click', () => {
                    selectedWorkflowId = workflow.id;
                    renderWorkflowGraph(); // Update graph
                    renderWorkflowDetails(); // Update details
                    document.querySelectorAll('#workflow-list li').forEach(item => {
                       item.style.backgroundColor = ''; // Remove highlight from others
                    });
                    li.style.backgroundColor = '#e9ecef'; // Highlight selected
                });

                if (workflow.id === selectedWorkflowId) {
                    li.style.backgroundColor = '#e9ecef';
                }

                workflowListEl.appendChild(li);
            });
        } else {
            workflowListEl.innerHTML = "<li>Workflow data not available or invalid format.</li>";
        }
    }


	// --- Rendering Functions (Keep existing ones like renderAgentList, renderProjectList, etc.) ---
	function renderAgentList() {
		if (!agentList) return;
		agentList.innerHTML = "";
		const agents = currentData.agents || [];
		if (agents.length === 0) {
			agentList.innerHTML = "<li>No agents active.</li>";
			return;
		}
		agents.forEach((agent) => {
			if (!agent || !agent.id) return; // Skip invalid agent data
			const li = document.createElement("li");
			const statusClass = `status-${agent.status || "offline"}`;
			li.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${
				agent.status || "offline"
			}"></span>
                <strong>${agent.name || agent.id}</strong> (${
				agent.role || "N/A"
			}) ${agent.group ? `[${agent.group}]` : ""}
                <div class="agent-details">
                    <small>ID: ${agent.id}</small><br>
                    <small>Capabilities: ${
											agent.capabilities?.join(", ") || "None"
										}</small><br>
                    ${
											agent.current_task
												? `<small title="${
														agent.current_task
												  }">Task: ${agent.current_task.substring(
														0,
														30
												  )}...</small><br>`
												: "<small>Task: Idle</small><br>"
										}
                    ${
											agent.current_plan_summary
												? `<small title="${
														agent.current_plan_summary
												  }">Plan: ${agent.current_plan_summary.substring(
														0,
														30
												  )}...</small><br>`
												: ""
										}
                    ${
											agent.status === "busy" &&
											agent.progress_metric !== undefined &&
											agent.progress_metric !== null
												? `<small>Progress: ${(
														agent.progress_metric * 100
												  ).toFixed(0)}%</small><br>`
												: ""
										}
                    ${
											agent.error_info
												? `<small style="color: red;" title="${
														agent.error_info
												  }">Error: ${agent.error_info.substring(
														0,
														30
												  )}...</small><br>`
												: ""
										}
                    <small>Last Heartbeat: ${
											agent.last_heartbeat
												? new Date(agent.last_heartbeat).toLocaleString()
												: "Never"
										}</small>
                </div>
            `;
			agentList.appendChild(li);
		});
	}

	function renderProjectList() {
		if (!projectList) return;
		projectList.innerHTML = "";
		const projects = currentData.projects ? Object.values(currentData.projects) : [];
		if (projects.length === 0) {
			projectList.innerHTML = "<li>No projects defined yet.</li>";
			return;
		}
		projects.sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
		projects.forEach((project) => {
			if (!project || !project.id) return; // Skip invalid project data
			const li = document.createElement("li");
			const statusClass = `status-${project.status || "planning"}`;
			const goalCount = project.goal_ids?.length || 0;
			const projectInfo = document.createElement("div");
			projectInfo.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${project.status || "planning"}"></span>
                <strong>${project.name || project.id}</strong>
                <span style="font-size: 0.8em; color: #666;">(${goalCount} goal${goalCount !== 1 ? "s" : ""})</span>
                <div class="project-details" style="font-size: 0.85em; color: #555; margin-left: 18px; margin-top: 4px;">
                    <small>ID: ${project.id}</small><br>
                    ${project.lead_agent_id ? `<small>Lead: ${project.lead_agent_id}</small><br>` : ""}
                    ${project.description ? `<small title="${project.description}">Desc: ${project.description.substring(0, 40)}...</small><br>` : ""}
                    <small>Created: ${project.created_at ? new Date(project.created_at).toLocaleDateString() : "N/A"}</small>
                </div>`;
			li.appendChild(projectInfo);
			const buttonContainer = document.createElement("div");
			buttonContainer.style.marginTop = "5px";
			const detailsBtn = document.createElement("button");
			detailsBtn.textContent = "...";
			detailsBtn.title = "Prepare Get Project Details Command";
			detailsBtn.style.padding = "1px 4px";
			detailsBtn.style.fontSize = "0.8em";
			detailsBtn.onclick = (e) => {
				e.stopPropagation();
				prepareAndShowCommand("get_project_details", { project_id: project.id });
			};
			buttonContainer.appendChild(detailsBtn);
			li.appendChild(buttonContainer);
			projectList.appendChild(li);
		});
	}

	function renderGoalList() {
		if (!goalList) return;
		goalList.innerHTML = "";
		const goals = currentData.goals ? Object.values(currentData.goals) : [];
		if (goals.length === 0) {
			goalList.innerHTML = "<li>No goals defined yet.</li>";
			return;
		}
		goals.forEach((goal) => {
			if (!goal || !goal.id) return; // Skip invalid goal data
			const li = document.createElement("li");
			const statusClass = `status-${goal.status || "backlog"}`;
			const workflowCount = goal.workflow_ids?.length || 0;
			li.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${goal.status || "backlog"}"></span>
                <strong>${goal.name || goal.id}</strong>
                <span style="font-size: 0.8em; color: #666;">(${workflowCount} workflow${workflowCount !== 1 ? "s" : ""})</span>
                 <div class="goal-details" style="font-size: 0.85em; color: #555; margin-left: 18px; margin-top: 4px;">
                    <small>ID: ${goal.id}</small><br>
                    ${goal.parent_project_id ? `<small>Project: ${goal.parent_project_id}</small><br>` : ""}
                    ${goal.description ? `<small title="${goal.description}">Desc: ${goal.description.substring(0, 40)}...</small><br>` : ""}
                 </div>`;
			const detailsBtn = document.createElement("button");
			detailsBtn.textContent = "...";
			detailsBtn.title = "Get Goal Details";
			detailsBtn.style.padding = "1px 4px";
			detailsBtn.style.fontSize = "0.8em";
			detailsBtn.style.marginLeft = "10px";
			detailsBtn.onclick = (e) => {
				e.stopPropagation();
				prepareAndShowCommand("get_goal_details", { goal_id: goal.id });
			};
			li.querySelector(".goal-details").appendChild(detailsBtn);
			goalList.appendChild(li);
		});
	}

    function renderWorkflowDetails() {
        if (!workflowStepDetailsContainer) return;
        if (!selectedWorkflowId || !currentData || !currentData.workflows || !currentData.workflows[selectedWorkflowId]) {
            workflowStepDetailsContainer.innerHTML = "<p>Select a workflow to view details.</p>";
            return;
        }

        const workflow = currentData.workflows[selectedWorkflowId];
        if (!workflow.steps || workflow.steps.length === 0) {
            workflowStepDetailsContainer.innerHTML = `<p>Workflow '${workflow.name || workflow.id}' has no steps defined.</p>`;
            return;
        }

        workflowStepDetailsContainer.innerHTML = ""; // Clear previous details
        const list = document.createElement("ul");
        list.style.listStyle = "none"; list.style.padding = "0"; list.style.fontSize = "0.9em";

        workflow.steps.forEach((step) => {
            const li = document.createElement("li");
            li.style.marginBottom = "8px"; li.style.paddingBottom = "8px"; li.style.borderBottom = "1px dashed #eee";
            const statusClass = `status-${step.status || "pending"}`;
            li.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${step.status || "pending"}"></span>
                <strong>${step.step_id}:</strong> ${step.description || "No description"} <br>
                <small style="margin-left: 20px;">
                    ${step.assigned_agent_id ? `Agent: ${step.assigned_agent_id}<br>` : ""}
                    ${step.assigned_role ? `Role: ${step.assigned_role}<br>` : ""}
                    ${step.depends_on && step.depends_on.length > 0 ? `Depends On: ${step.depends_on.join(", ")}<br>` : ""}
                    ${step.tool_to_call ? `Tool: ${step.tool_to_call}<br>` : ""}
                    ${step.external_task_id ? `External Task: ${step.external_task_id}<br>` : ""}
                    ${step.error ? `<span style="color:red;">Error: ${step.error}</span><br>` : ""}
                    ${step.result ? `Result: ${JSON.stringify(step.result).substring(0, 50)}...<br>` : ""}
                </small>`;
            list.appendChild(li);
        });
        workflowStepDetailsContainer.appendChild(list);
    }

    function renderWorkflowGraph() {
        if (typeof cytoscape === "undefined") {
            console.error("Cytoscape library not loaded yet. Skipping workflow graph rendering.");
            if (cyWorkflowContainer) cyWorkflowContainer.innerHTML = '<p style="color: red;">Error: Graph library (Cytoscape) not loaded.</p>';
            return;
        }
        if (!cyWorkflowContainer) return;

        if (!selectedWorkflowId || !currentData || !currentData.workflows || !currentData.workflows[selectedWorkflowId]) {
            cyWorkflowContainer.innerHTML = "<p>Select a workflow to view its graph.</p>";
            if (cyWorkflow) { cyWorkflow.destroy(); cyWorkflow = null; }
            return;
        }

        const workflow = currentData.workflows[selectedWorkflowId];
        if (!workflow.steps || !Array.isArray(workflow.steps)) {
            cyWorkflowContainer.innerHTML = `<p>Workflow '${workflow.name || workflow.id}' has no steps or invalid step data.</p>`;
            if (cyWorkflow) { cyWorkflow.destroy(); cyWorkflow = null; }
            return;
        }

        const elements = [];
        workflow.steps.forEach((step) => {
             if (!step || !step.step_id) return; // Skip invalid steps
            elements.push({
                group: 'nodes',
                data: {
                    id: step.step_id,
                    label: `${step.step_id}\n(${step.status || "pending"})`,
                    status: step.status || "pending",
                    details: step,
                },
            });
            (step.depends_on || []).forEach((depId) => {
                // Ensure dependency exists as a step before adding edge
                if (workflow.steps.some(s => s.step_id === depId)) {
                    elements.push({
                         group: 'edges',
                        data: {
                            id: `${depId}->${step.step_id}`,
                            source: depId,
                            target: step.step_id,
                        },
                    });
                } else {
                    console.warn(`Dependency ${depId} for step ${step.step_id} not found in workflow steps.`);
                }
            });
        });

        const layoutOptions = {
            name: "dagre", rankDir: "LR", spacingFactor: 1.2, animate: true, animationDuration: 300
        };

        if (!cyWorkflow) {
            cyWorkflow = cytoscape({
                container: cyWorkflowContainer,
                elements: elements,
                style: [
                    { selector: "node", style: { 'background-color': (ele) => { /* ... status colors ... */
                        switch (ele.data("status")) {
                            case "completed": return "#90ee90"; case "in_progress": return "#add8e6"; case "failed": return "#ffcccb"; case "pending": return "#d3d3d3"; default: return "#808080";
                        }
                    }, label: "data(label)", 'font-size': "9px", 'text-valign': "center", 'text-halign': "center", 'text-wrap': "wrap", 'text-max-width': "70px", width: "80px", height: "40px", shape: "round-rectangle" } },
                    { selector: "edge", style: { width: 1.5, 'line-color': "#ccc", 'target-arrow-color': "#ccc", 'target-arrow-shape': "triangle", 'curve-style': "bezier" } }
                ],
                layout: layoutOptions
            });
            // Add tooltip logic (similar to agent graph, but using step details)
             if (!tooltip) { /* Create tooltip if needed */
                 tooltip = document.createElement("div"); tooltip.id = "cy-tooltip"; tooltip.style.position = "absolute"; tooltip.style.display = "none"; tooltip.style.padding = "10px"; tooltip.style.background = "rgba(0, 0, 0, 0.7)"; tooltip.style.color = "white"; tooltip.style.border = "1px solid #ccc"; tooltip.style.borderRadius = "4px"; tooltip.style.fontSize = "12px"; tooltip.style.pointerEvents = "none"; document.body.appendChild(tooltip);
             }
             cyWorkflow.on("mouseover", "node", function (event) { /* Show step tooltip */
                 if (!tooltip) return; const node = event.target; const step = node.data("details"); const pos = event.renderedPosition; if (!step) return;
                 tooltip.innerHTML = `<strong>Step: ${step.step_id || "N/A"}</strong><br>Status: ${step.status || "pending"}<br>Desc: ${step.description?.substring(0, 50) || "N/A"}...<br>${step.assigned_agent_id ? `Agent: ${step.assigned_agent_id}<br>` : ""}${step.assigned_role ? `Role: ${step.assigned_role}<br>` : ""}${step.error ? `<span style="color:red;">Error: ${step.error}</span>` : ""}`;
                 tooltip.style.left = pos.x + 10 + "px"; tooltip.style.top = pos.y + 10 + "px"; tooltip.style.display = "block";
             });
             cyWorkflow.on("mouseout", "node", function () { if (tooltip) tooltip.style.display = "none"; });
             cyWorkflow.on("position", "node", function (event) { /* Update tooltip position */
                 if (tooltip && tooltip.style.display === 'block') { const node = event.target; const pos = node.renderedPosition(); tooltip.style.left = pos.x + 10 + 'px'; tooltip.style.top = pos.y + 10 + 'px'; }
             });

        } else {
            // Efficient update for existing graph
            const nodesToAdd = []; const edgesToAdd = []; const elementsToUpdate = [];
            const existingNodeIds = new Set(cyWorkflow.nodes().map(n => n.id()));
            const existingEdgeIds = new Set(cyWorkflow.edges().map(e => e.id()));

            workflow.steps.forEach(step => {
                 if (!step || !step.step_id) return;
                 const nodeData = { id: step.step_id, label: `${step.step_id}\n(${step.status || "pending"})`, status: step.status || "pending", details: step };
                 if (existingNodeIds.has(step.step_id)) {
                     elementsToUpdate.push({ group: 'nodes', data: nodeData });
                 } else {
                     nodesToAdd.push({ group: 'nodes', data: nodeData });
                 }
                 (step.depends_on || []).forEach(depId => {
                     if (workflow.steps.some(s => s.step_id === depId)) {
                         const edgeId = `${depId}->${step.step_id}`;
                         if (!existingEdgeIds.has(edgeId)) {
                             edgesToAdd.push({ group: 'edges', data: { id: edgeId, source: depId, target: step.step_id } });
                         }
                         // No need to update edges usually unless properties change
                     }
                 });
            });

            const nodesToRemove = cyWorkflow.nodes().filter(node => !workflow.steps.some(step => step.step_id === node.id()));
            const edgesToRemove = cyWorkflow.edges().filter(edge => {
                const sourceExists = workflow.steps.some(step => step.step_id === edge.source().id());
                const targetExists = workflow.steps.some(step => step.step_id === edge.target().id());
                 const dependencyExists = workflow.steps.some(step => step.step_id === edge.target().id() && (step.depends_on || []).includes(edge.source().id()));
                return !sourceExists || !targetExists || !dependencyExists;
            });

            cyWorkflow.remove(nodesToRemove);
            cyWorkflow.remove(edgesToRemove);
            if (nodesToAdd.length > 0) cyWorkflow.add(nodesToAdd);
            if (edgesToAdd.length > 0) cyWorkflow.add(edgesToAdd);

            elementsToUpdate.forEach(el => cyWorkflow.getElementById(el.data.id).data(el.data));
            cyWorkflow.style().update(); // Update styles for changed statuses

            if (nodesToAdd.length > 0 || nodesToRemove.length > 0 || edgesToAdd.length > 0 || edgesToRemove.length > 0) {
                cyWorkflow.layout(layoutOptions).run();
            }
        }
    }


	function renderAgentGraph() {
		// Check if Cytoscape is loaded
		if (typeof cytoscape === "undefined") {
			console.error("Cytoscape library not loaded yet. Skipping graph rendering.");
			if (cyContainer) cyContainer.innerHTML = '<p style="color: red;">Error: Graph library (Cytoscape) not loaded.</p>';
			return;
		}
		if (!cyContainer) return;

		const agents = currentData.agents || [];
		const threads = currentData.threads || {};

		const layoutOptions = {
			name: "cose", animate: true, animationDuration: 500, fit: true, padding: 30, idealEdgeLength: 100, nodeOverlap: 4, nestingFactor: 1.2, gravity: 1, numIter: 1000, initialTemp: 400, coolingFactor: 0.99, minTemp: 1.0
		};

		// Initialize or update Cytoscape
		if (!cy) {
			const elements = [];
			agents.forEach((agent) => {
                 if (!agent || !agent.id) return;
				elements.push({ group: 'nodes', data: { id: agent.id, label: agent.name || agent.id, status: agent.status || "offline", details: agent } });
			});
			const edges = new Set();
			Object.values(threads).forEach((thread) => {
                 if (!thread || !thread.participants) return;
				const participants = thread.participants || [];
				for (let i = 0; i < participants.length; i++) {
					for (let j = i + 1; j < participants.length; j++) {
						const source = participants[i]; const target = participants[j];
                         if (!source || !target) continue; // Skip if participant ID is invalid
						const edgeId = [source, target].sort().join("-");
						if (!edges.has(edgeId)) {
							// Ensure both nodes exist before adding edge
                             if (agents.some(a => a.id === source) && agents.some(a => a.id === target)) {
                                 elements.push({ group: 'edges', data: { id: edgeId, source: source, target: target } });
                                 edges.add(edgeId);
                             }
						}
					}
				}
			});

			cy = cytoscape({
				container: cyContainer, elements: elements,
				style: [
                    { selector: "node", style: { 'background-color': (ele) => { /* ... status colors ... */
                        switch (ele.data("status")) {
                            case "online": return "#90ee90"; case "available": return "#90ee90"; case "idle": return "#add8e6"; case "busy": return "#ffa500"; case "offline": return "#d3d3d3"; case "error": return "#ff7f7f"; default: return "#808080";
                        }
                    }, label: "data(label)", 'font-size': "10px", 'text-valign': "bottom", 'text-margin-y': "2px", width: "30px", height: "30px" } },
                    { selector: "edge", style: { width: 1, 'line-color': "#ccc", 'curve-style': "bezier" } }
                ],
				layout: { ...layoutOptions, animate: false } // No animation on initial layout
			});

			// Add tooltip logic
            if (!tooltip) { /* Create tooltip if needed */
                 tooltip = document.createElement("div"); tooltip.id = "cy-tooltip"; tooltip.style.position = "absolute"; tooltip.style.display = "none"; tooltip.style.padding = "10px"; tooltip.style.background = "rgba(0, 0, 0, 0.7)"; tooltip.style.color = "white"; tooltip.style.border = "1px solid #ccc"; tooltip.style.borderRadius = "4px"; tooltip.style.fontSize = "12px"; tooltip.style.pointerEvents = "none"; document.body.appendChild(tooltip);
            }
			cy.on("mouseover", "node", (event) => { /* Show agent tooltip */
                 if (!tooltip) return; const node = event.target; const agent = node.data("details"); const pos = event.renderedPosition; if (!agent) return;
                 tooltip.innerHTML = `<strong>${agent.name || agent.id}</strong><br>Status: ${agent.status || "offline"}<br>Role: ${agent.role || "N/A"}<br>Task: ${agent.current_task || "Idle"} ${agent.status === "busy" && agent.progress_metric !== undefined ? `(${agent.progress_metric * 100}%)` : ""}<br>Last Seen: ${agent.last_heartbeat ? new Date(agent.last_heartbeat).toLocaleString() : "Never"}${agent.error_info ? `<br><span style="color:red;">Error: ${agent.error_info}</span>` : ""}`;
                 tooltip.style.left = pos.x + 10 + "px"; tooltip.style.top = pos.y + 10 + "px"; tooltip.style.display = "block";
            });
			cy.on("mouseout", "node", () => { if (tooltip) tooltip.style.display = "none"; });
			cy.on("position", "node", (event) => { /* Update tooltip position */
                 if (tooltip && tooltip.style.display === 'block') { const node = event.target; const pos = node.renderedPosition(); tooltip.style.left = pos.x + 10 + 'px'; tooltip.style.top = pos.y + 10 + 'px'; }
            });

		} else {
			// --- More efficient graph update ---
            const nodesToUpdate = []; const nodesToAdd = []; const edgesToAdd = [];
            const existingNodeIds = new Set(cy.nodes().map(n => n.id()));
            const newNodeIds = new Set(agents.map(a => a.id));
            const currentEdges = new Map(cy.edges().map(e => [e.id(), e]));
            const newEdges = new Set();

            // Nodes to remove
            const nodesToRemove = cy.nodes().filter(node => !newNodeIds.has(node.id()));
            cy.remove(nodesToRemove);

            // Nodes to add/update
            agents.forEach(agent => {
                 if (!agent || !agent.id) return;
                 const nodeData = { id: agent.id, label: agent.name || agent.id, status: agent.status || 'offline', details: agent };
                 if (existingNodeIds.has(agent.id)) {
                     const node = cy.getElementById(agent.id);
                     if (node.data('status') !== nodeData.status || JSON.stringify(node.data('details')) !== JSON.stringify(agent)) {
                        nodesToUpdate.push({ group: 'nodes', data: nodeData });
                     }
                 } else {
                    nodesToAdd.push({ group: 'nodes', data: nodeData });
                 }
            });

            // Edges to add/remove
            Object.values(threads).forEach((thread) => {
                 if (!thread || !thread.participants) return;
				const participants = thread.participants || [];
                for (let i = 0; i < participants.length; i++) {
                    for (let j = i + 1; j < participants.length; j++) {
                        const source = participants[i]; const target = participants[j];
                        if (!source || !target) continue;
                        const edgeId = [source, target].sort().join("-");
                        // Only add if both nodes exist in the *current* agent data
                        if (newNodeIds.has(source) && newNodeIds.has(target)) {
                            newEdges.add(edgeId);
                            if (!currentEdges.has(edgeId)) {
                                edgesToAdd.push({ group: 'edges', data: { id: edgeId, source: source, target: target } });
                            }
                        }
                    }
                }
            });
             const edgesToRemove = cy.edges().filter(edge => !newEdges.has(edge.id()));
             cy.remove(edgesToRemove);

            // Batch apply changes
            if (nodesToAdd.length > 0) cy.add(nodesToAdd);
            if (edgesToAdd.length > 0) cy.add(edgesToAdd);
            if (nodesToUpdate.length > 0) {
                 nodesToUpdate.forEach(update => cy.getElementById(update.data.id).data(update.data));
                 cy.style().update(); // Update styles for status changes
            }

            // Re-run layout only if structure changed
            if (nodesToAdd.length > 0 || nodesToRemove.length > 0 || edgesToAdd.length > 0 || edgesToRemove.length > 0) {
                cy.layout(layoutOptions).run();
            }
		}
	}

	// --- Interaction Graph Rendering (with efficient updates) ---
	const renderInteractionGraph = (agents = [], interactions = []) => {
		const container = document.getElementById("cy-interaction-graph");
		if (!container) return;
		if (typeof cytoscape === "undefined") {
			console.error("Cytoscape library not loaded yet.");
			container.innerHTML = '<p style="color: red;">Error: Graph library not loaded.</p>';
			return;
		}

		agents = Array.isArray(agents) ? agents : [];
		interactions = Array.isArray(interactions) ? interactions : [];

        const layoutOptions = {
             name: 'cose', animate: true, animationDuration: 500, fit: true, padding: 40, idealEdgeLength: 120, nodeOverlap: 10
        };

		// Initialize or update
		if (!cyInteraction) {
            const elements = [];
            // Initial nodes
            agents.forEach(agent => {
                if (!agent || !agent.id) return;
                elements.push({ group: 'nodes', data: { id: agent.id, label: `${agent.name || agent.id} (${agent.role || "N/A"})`, group: agent.group || 'default', status: agent.status || 'offline' }, classes: `status-${agent.status || "offline"}` });
            });
            // Initial edges (aggregated)
            const interactionMap = new Map();
            interactions.forEach(interaction => {
                if (!interaction || !interaction.source || !interaction.target) return;
                const key = [interaction.source, interaction.target].sort().join('-');
                interactionMap.set(key, (interactionMap.get(key) || 0) + (interaction.count || 1));
            });
            interactionMap.forEach((count, key) => {
                 const [sourceId, targetId] = key.split('-');
                 if (agents.some(a=> a.id === sourceId) && agents.some(a=> a.id === targetId)) {
                     elements.push({ group: 'edges', data: { id: `interaction_${sourceId}_${targetId}`, source: sourceId, target: targetId, label: count } });
                 }
            });

			cyInteraction = cytoscape({
				container: container, elements: elements,
				style: [
                    { selector: 'node', style: { /* ... node styles ... */
                        'background-color': (ele) => { /* ... status colors ... */
                             switch (ele.data("status")) { case "online": return "#90ee90"; case "available": return "#90ee90"; case "idle": return "#add8e6"; case "busy": return "#ffa500"; case "offline": return "#d3d3d3"; case "error": return "#ff7f7f"; default: return "#808080"; }
                        }, label: 'data(label)', 'font-size': '10px', 'text-valign': 'bottom', 'text-halign': 'center', 'text-margin-y': '2px', width: '35px', height: '35px'
                    }},
                    { selector: 'edge', style: { /* ... edge styles ... */
                        width: 2, 'line-color': '#aab', 'target-arrow-shape': 'triangle', 'target-arrow-color': '#aab', 'curve-style': 'bezier', label: 'data(label)', 'font-size': '9px', color: '#333', 'text-rotation': 'autorotate', 'text-background-opacity': 0.7, 'text-background-color': 'white', 'text-background-padding': '1px'
                    }}
                ],
				layout: {...layoutOptions, animate: false}
			});
             // Add tooltip logic (reusing shared tooltip)
             if (!tooltip) { /* Create tooltip if needed */
                 tooltip = document.createElement("div"); tooltip.id = "cy-tooltip"; tooltip.style.position = "absolute"; tooltip.style.display = "none"; tooltip.style.padding = "10px"; tooltip.style.background = "rgba(0, 0, 0, 0.7)"; tooltip.style.color = "white"; tooltip.style.border = "1px solid #ccc"; tooltip.style.borderRadius = "4px"; tooltip.style.fontSize = "12px"; tooltip.style.pointerEvents = "none"; document.body.appendChild(tooltip);
             }
             cyInteraction.on("mouseover", "node", (event) => { /* Show agent tooltip */
                 if (!tooltip) return; const node = event.target; const agent = agents.find(a => a.id === node.id()); const pos = event.renderedPosition; if (!agent) return;
                 tooltip.innerHTML = `<strong>${agent.name || agent.id}</strong><br>Status: ${agent.status || 'offline'}<br>Role: ${agent.role || 'N/A'}<br>Task: ${agent.current_task || 'Idle'}<br>Last Seen: ${agent.last_heartbeat ? new Date(agent.last_heartbeat).toLocaleString() : 'Never'}`;
                 tooltip.style.left = pos.x + 15 + 'px'; tooltip.style.top = pos.y + 15 + 'px'; tooltip.style.display = 'block';
             });
             cyInteraction.on("mouseout", "node", () => { if (tooltip) tooltip.style.display = 'none'; });
             cyInteraction.on("position", "node", function (event) { /* Update tooltip position */
                if (tooltip && tooltip.style.display === 'block') { const node = event.target; const pos = node.renderedPosition(); tooltip.style.left = pos.x + 10 + 'px'; tooltip.style.top = pos.y + 10 + 'px'; }
            });

		} else {
			// Efficient Update Logic for Interaction Graph
            const nodesToUpdate = []; const nodesToAdd = []; const edgesToAdd = [];
            const existingNodeIds = new Set(cyInteraction.nodes().map(n => n.id()));
            const newNodeIds = new Set(agents.map(a => a.id));
            const currentEdges = new Map(cyInteraction.edges().map(e => [`${e.source().id()}-${e.target().id()}`, e])); // Use source-target as key
            const newEdges = new Map(); // key=sorted-pair, value=count
            const interactionMap = new Map();

            // Nodes to remove
            const nodesToRemove = cyInteraction.nodes().filter(node => !newNodeIds.has(node.id()));
            cyInteraction.remove(nodesToRemove);

            // Nodes to add/update
            agents.forEach(agent => {
                 if (!agent || !agent.id) return;
                 const nodeData = { id: agent.id, label: `${agent.name || agent.id} (${agent.role || "N/A"})`, group: agent.group || 'default', status: agent.status || 'offline' };
                 const nodeClasses = `status-${agent.status || "offline"}`;
                 if (existingNodeIds.has(agent.id)) {
                     const node = cyInteraction.getElementById(agent.id);
                     if (node.data('status') !== nodeData.status || node.data('label') !== nodeData.label) {
                        nodesToUpdate.push({ group: 'nodes', data: nodeData, classes: nodeClasses });
                     }
			// Add tooltip div if it doesn't exist (shared)
			if (!tooltip) {
				tooltip = document.createElement("div");
				tooltip.id = "cy-tooltip";
				tooltip.style.position = "absolute";
				tooltip.style.display = "none";
				tooltip.style.padding = "10px";
				tooltip.style.background = "rgba(0, 0, 0, 0.7)";
				tooltip.style.color = "white";
				tooltip.style.border = "1px solid #ccc";
				tooltip.style.borderRadius = "4px";
				tooltip.style.fontSize = "12px";
				tooltip.style.pointerEvents = "none";
				document.body.appendChild(tooltip);
			}

			// Hover events for tooltip
			cy.on("mouseover", "node", (event) => {
				const node = event.target;
				const agent = node.data("details");
				const pos = event.renderedPosition; // Use renderedPosition for positioning

				if (!agent) return;

				tooltip.innerHTML = `
                    <strong>${agent.name || agent.id}</strong><br>
                    Status: ${agent.status || "offline"}<br>
                     Role: ${agent.role || "N/A"}<br> 
                    Task: ${agent.current_task || "Idle"} ${
					agent.status === "busy" &&
					agent.progress_metric !== undefined &&
					agent.progress_metric !== null
						? `(${agent.progress_metric * 100}%)`
						: ""
				}<br>
                    Last Seen: ${
											agent.last_heartbeat
												? new Date(agent.last_heartbeat).toLocaleString()
												: "Never"
										}
                     ${
												agent.error_info
													? `<br><span style="color:red;">Error: ${agent.error_info}</span>`
													: ""
											}
                `;
				tooltip.style.left = pos.x + 10 + "px";
				tooltip.style.top = pos.y + 10 + "px";
				tooltip.style.display = "block";
			});

			cy.on("mouseout", "node", (event) => {
				if (tooltip) tooltip.style.display = "none";
			});

			// Update tooltip position on node move
			cy.on("position", "node", function (event) {
				if (tooltip && tooltip.style.display === "block") {
					const node = event.target;
					const pos = node.renderedPosition();
					tooltip.style.left = pos.x + 10 + "px";
					tooltip.style.top = pos.y + 10 + "px";
				}
			});
		} else {
			// Update existing graph
			const agentIdsInData = agents.map((a) => a.id);
			// Remove nodes not present in new data
			cy.nodes().forEach((node) => {
				if (!agentIdsInData.includes(node.id())) {
					cy.remove(node);
				}
			});
			// Add/Update nodes
			agents.forEach((agent) => {
				let existingNode = cy.getElementById(agent.id);
				if (existingNode.length > 0) {
					existingNode.data("details", agent);
					existingNode.data("status", agent.status || "offline");
				} else {
					cy.add({
						data: {
							id: agent.id,
							label: agent.name || agent.id,
							status: agent.status || "offline",
							details: agent,
						},
					});
				}
			});
			// Remove old edges
			cy.edges().remove();
			// Add new edges based on threads
			const edges = new Set();
			Object.values(currentData.threads || {}).forEach((thread) => {
				const participants = thread.participants || [];
				for (let i = 0; i < participants.length; i++) {
					for (let j = i + 1; j < participants.length; j++) {
						const source = participants[i];
						const target = participants[j];
						const edgeId = [source, target].sort().join("-");
						if (
							!edges.has(edgeId) &&
							cy.getElementById(source).length > 0 &&
							cy.getElementById(target).length > 0
						) {
							cy.add({ data: { id: edgeId, source: source, target: target } });
							edges.add(edgeId);
						}
					}
				}
			});

			// Re-run layout
			cy.layout({ name: "cose", animate: true, padding: 30 }).run();
		}
	}

	// --- NEW: Interaction Graph Rendering ---
	// Function to render the agent interaction graph
	const renderInteractionGraph = (agents = [], interactions = []) => {
		// Removed type annotations
		const container = document.getElementById("cy-interaction-graph"); // Use the new ID from HTML update
		if (!container) {
			// console.error('Container #cy-interaction-graph not found.'); // Don't log error if element just missing
			return; // Exit if container doesn't exist
		}
		if (typeof cytoscape === "undefined") {
			console.error("Cytoscape library not loaded yet.");
			container.innerHTML =
				'<p style="color: red;">Error: Graph library not loaded.</p>';
			return;
		}

		// Ensure data are arrays (redundant checks, but safe)
		agents = Array.isArray(agents) ? agents : [];
		interactions = Array.isArray(interactions) ? interactions : [];

		const elements = [];

		// Nodes (Agents)
		agents.forEach((agent) => {
			if (!agent || !agent.id) return; // Skip invalid agent data
			elements.push({
				group: "nodes",
				data: {
					id: agent.id,
					label: `${agent.name || agent.id} (${agent.role || "N/A"})`, // Use Role in label
					group: agent.group || "default",
					status: agent.status || "offline", // Store status for styling
				},
				// Add classes based on status for styling via stylesheet
				classes: `status-${agent.status || "offline"}`,
			});
		});

		// Edges (Interactions)
		interactions.forEach((interaction, index) => {
			const sourceId = interaction.source;
			const targetId = interaction.target;
			// Ensure both source and target agents exist in the current agent list
			const sourceExists = agents.some((a) => a.id === sourceId);
			const targetExists = agents.some((a) => a.id === targetId);

			if (sourceExists && targetExists) {
				elements.push({
					group: "edges",
					data: {
						id: `interaction_${index}`, // Use index for unique ID
						source: sourceId,
						target: targetId,
						label: interaction.count, // Display interaction count
						// Potentially add interaction type or timestamp if needed for styling/tooltip
						type: interaction.type, // Store type
						timestamp: interaction.timestamp, // Store timestamp
					},
				});
			} else {
				console.warn(
					`Skipping interaction edge: Node not found for ${sourceId} or ${targetId}`
				);
			}
		});

		// Initialize or update Cytoscape for the interaction graph
		if (!cyInteraction) {
			// Initialize
			cyInteraction = cytoscape({
				container: container,
				elements: elements,
				style: [
					// Define styles for the interaction graph
					{
						selector: "node",
						style: {
							"background-color": (ele) => {
								// Consistent status colors
								switch (ele.data("status")) {
									case "online":
										return "#90ee90"; // LightGreen
									case "available":
										return "#90ee90";
									case "idle":
										return "#add8e6"; // LightBlue
									case "busy":
										return "#ffa500"; // Orange
									case "offline":
										return "#d3d3d3"; // LightGray
									case "error":
										return "#ff7f7f"; // Light Red
									default:
										return "#808080"; // Gray
								}
							},
							label: "data(label)",
							"font-size": "10px",
							"text-valign": "bottom",
							"text-halign": "center",
							"text-margin-y": "2px",
							width: "35px", // Slightly larger nodes maybe
							height: "35px",
						},
					},
					{
						selector: "edge",
						style: {
							width: 2, // Thicker edges for interactions
							"line-color": "#aab", // Different edge color
							"target-arrow-shape": "triangle",
							"target-arrow-color": "#aab",
							"curve-style": "bezier",
							label: "data(label)", // Show count on edge
							"font-size": "9px",
							color: "#333",
							"text-rotation": "autorotate",
							"text-background-opacity": 0.7,
							"text-background-color": "white",
							"text-background-padding": "1px",
						},
					},
				],
				layout: {
					name: "cose", // Use cose layout again, or try another one like 'circle' or 'grid'
					animate: false,
					padding: 40,
					idealEdgeLength: 120, // Adjust spacing
					nodeOverlap: 10,
					// Add more layout options if needed
				},
			});

			// Tooltip logic for interaction graph nodes (can reuse the shared tooltip element)
			if (!tooltip) {
				// Create tooltip if it wasn't created by the other graph
				tooltip = document.createElement("div");
				tooltip.id = "cy-tooltip";
				// ... (set tooltip styles as before) ...
				tooltip.style.position = "absolute";
				tooltip.style.display = "none";
				tooltip.style.padding = "10px";
				tooltip.style.background = "rgba(0, 0, 0, 0.7)";
				tooltip.style.color = "white";
				tooltip.style.border = "1px solid #ccc";
				tooltip.style.borderRadius = "4px";
				tooltip.style.fontSize = "12px";
				tooltip.style.pointerEvents = "none";
				document.body.appendChild(tooltip);
			}

			cyInteraction.on("mouseover", "node", (event) => {
				const node = event.target;
				const agent = agents.find((a) => a.id === node.id()); // Find agent data
				const pos = event.renderedPosition;
				if (!agent || !tooltip) return;

				tooltip.innerHTML = `
                     <strong>${agent.name || agent.id}</strong><br>
                     Status: ${agent.status || "offline"}<br>
                     Role: ${agent.role || "N/A"}<br>
                     Task: ${agent.current_task || "Idle"}<br>
                     Last Seen: ${
												agent.last_heartbeat
													? new Date(agent.last_heartbeat).toLocaleString()
													: "Never"
											}
                 `;
				tooltip.style.left = pos.x + 15 + "px";
				tooltip.style.top = pos.y + 15 + "px";
				tooltip.style.display = "block";
			});

			cyInteraction.on("mouseout", "node", (event) => {
				if (tooltip) tooltip.style.display = "none";
			});

			cyInteraction.on("position", "node", function (event) {
				if (tooltip && tooltip.style.display === "block") {
					const node = event.target;
					const pos = node.renderedPosition();
					tooltip.style.left = pos.x + 10 + "px";
					tooltip.style.top = pos.y + 10 + "px";
				}
			});
		} else {
			// Update existing graph
            // --- Efficient interaction graph update (similar logic) ---
            const nodesToUpdate = [];
            const nodesToAdd = [];
            const existingNodeIds = cyInteraction.nodes().map(n => n.id());
            const newNodeIds = agents.map(a => a.id);

            const nodesToRemove = cyInteraction.nodes().filter(node => !newNodeIds.includes(node.id()));
            cyInteraction.remove(nodesToRemove);

            agents.forEach(agent => {
                if (existingNodeIds.includes(agent.id)) {
                    const node = cyInteraction.getElementById(agent.id);
                     if (node.data('status') !== (agent.status || 'offline') || node.data('label') !== `${agent.name || agent.id} (${agent.role || "N/A"})`) {
                         nodesToUpdate.push({
                            group: 'nodes',
                            data: {
                                id: agent.id,
                                label: `${agent.name || agent.id} (${agent.role || "N/A"})`,
                                group: agent.group || "default",
                                status: agent.status || "offline",
                            },
                            classes: `status-${agent.status || "offline"}`,
                        });
                     }
                } else {
                    nodesToAdd.push({
                        group: 'nodes',
                        data: {
                            id: agent.id,
                            label: `${agent.name || agent.id} (${agent.role || "N/A"})`,
                            group: agent.group || "default",
                            status: agent.status || "offline",
                        },
                        classes: `status-${agent.status || "offline"}`,
                    });
                }
            });

             if (nodesToAdd.length > 0) cyInteraction.add(nodesToAdd);
             if (nodesToUpdate.length > 0) {
                 nodesToUpdate.forEach(update => {
                    const node = cyInteraction.getElementById(update.data.id);
                    node.data(update.data);
                    node.classes(update.classes); // Update classes too
                 });
                 cyInteraction.style().update(); // Apply style changes
             }

            // --- Interaction Edge Update ---
            const edgesToAdd = [];
            const currentEdges = cyInteraction.edges().map(e => `${e.data('source')}-${e.data('target')}`); // Use source-target for comparison
            const newEdges = new Set();
            const interactionMap = new Map(); // To aggregate counts

            // Aggregate interaction counts between pairs
            interactions.forEach(interaction => {
                const sourceId = interaction.source;
                const targetId = interaction.target;
                const key = [sourceId, targetId].sort().join('-'); // Ensure consistent key order
                interactionMap.set(key, (interactionMap.get(key) || 0) + interaction.count);
            });


            interactionMap.forEach((count, key) => {
                const [sourceId, targetId] = key.split('-');
                 const sourceExists = agents.some(a => a.id === sourceId);
                 const targetExists = agents.some(a => a.id === targetId);

                 if (sourceExists && targetExists) {
                     newEdges.add(`${sourceId}-${targetId}`); // Add sorted key
                     newEdges.add(`${targetId}-${sourceId}`); // Add reverse sorted key for checking existing edges

                     // Find existing edge (could be source-target or target-source)
                     let existingEdge = cyInteraction.edges(`[source = "${sourceId}"][target = "${targetId}"]`);
                     if (existingEdge.empty()) {
                        existingEdge = cyInteraction.edges(`[source = "${targetId}"][target = "${sourceId}"]`);
                     }


                     if (existingEdge.empty()) {
                         // Add new edge
                         edgesToAdd.push({
                             group: "edges",
                             data: {
                                 id: `interaction_${sourceId}_${targetId}`, // More stable ID
                                 source: sourceId,
                                 target: targetId,
                                 label: count,
                             },
                         });
                     } else {
                         // Update existing edge count if changed
                         if (existingEdge.data('label') != count) { // Use != for potential type difference
                             existingEdge.data('label', count);
                         }
                     }
                 }
            });


            // Find interaction edges to remove
            const edgesToRemove = cyInteraction.edges().filter(edge => !newEdges.has(`${edge.data('source')}-${edge.data('target')}`));
            cyInteraction.remove(edgesToRemove);

            if (edgesToAdd.length > 0) cyInteraction.add(edgesToAdd);

            // Re-run layout only if structure changed significantly
            if (nodesToAdd.length > 0 || nodesToRemove.length > 0 || edgesToAdd.length > 0 || edgesToRemove.length > 0) {
                cyInteraction.layout({
                    name: "cose",
                    animate: true,
                    animationDuration: 500,
                    fit: true,
                    padding: 40
                    // ... other options ...
                }).run();
            }
		}
	};

	function renderThreadList() {
		if (!threadList) return;
		threadList.innerHTML = "";
		(currentData.threads || []).forEach((thread) => {
			if (!thread || !thread.id) return; // Skip if thread or id is missing
			const li = document.createElement("li");
			li.style.cursor = "pointer"; // Make list item clickable
			li.dataset.threadId = thread.id;

			const threadInfo = document.createElement("div");
			threadInfo.style.display = "flex";
			threadInfo.style.justifyContent = "space-between";
			threadInfo.style.alignItems = "center";

			const titleSpan = document.createElement("span");
			titleSpan.textContent = thread.title || `Thread ${thread.id}`;
			titleSpan.style.fontWeight = "bold";

			const participantSpan = document.createElement("span");
			participantSpan.textContent = ` (${
				thread.participants?.length || 0
			} participants)`;
			participantSpan.style.fontSize = "0.8em";
			participantSpan.style.color = "#666";

			titleSpan.appendChild(participantSpan);
			threadInfo.appendChild(titleSpan);

			const buttonContainer = document.createElement("span");
			buttonContainer.style.marginLeft = "10px";

			const detailsBtn = document.createElement("button");
			detailsBtn.textContent = "...";
			detailsBtn.title = "Get Thread Details";
			detailsBtn.style.padding = "1px 4px";
			detailsBtn.style.fontSize = "0.8em";
			detailsBtn.onclick = (e) => {
				e.stopPropagation(); // Prevent the li click handler
				prepareAndShowCommand("get_thread_details", { thread_id: thread.id });
			};

			const addParticipantBtn = document.createElement("button");
			addParticipantBtn.textContent = "+";
			addParticipantBtn.title = "Add Participant";
			addParticipantBtn.style.padding = "1px 4px";
			addParticipantBtn.style.fontSize = "0.8em";
			addParticipantBtn.style.marginLeft = "3px";
			addParticipantBtn.onclick = (e) => {
				e.stopPropagation(); // Prevent the li click handler
				const agentIdToAdd = prompt("Enter Agent ID to add:");
				if (agentIdToAdd) {
					prepareAndShowCommand("add_participant_to_thread", {
						thread_id: thread.id,
						agent_id_to_add: agentIdToAdd,
						inviting_agent_id: "dashboard-user",
					});
				}
			};

			const removeParticipantBtn = document.createElement("button");
			removeParticipantBtn.textContent = "-";
			removeParticipantBtn.title = "Remove Participant";
			removeParticipantBtn.style.padding = "1px 4px";
			removeParticipantBtn.style.fontSize = "0.8em";
			removeParticipantBtn.style.marginLeft = "3px";
			removeParticipantBtn.onclick = (e) => {
				e.stopPropagation(); // Prevent the li click handler
				const agentIdToRemove = prompt("Enter Agent ID to remove:");
				if (agentIdToRemove) {
					prepareAndShowCommand("remove_participant_from_thread", {
						thread_id: thread.id,
						agent_id_to_remove: agentIdToRemove,
						removing_agent_id: "dashboard-user",
					});
				}
			};

			buttonContainer.appendChild(detailsBtn);
			buttonContainer.appendChild(addParticipantBtn);
			buttonContainer.appendChild(removeParticipantBtn);
			threadHeader.appendChild(buttonContainer);

			li.appendChild(threadHeader);

			// Apply highlight if this thread is selected
			if (thread.id === selectedThreadId) {
				li.style.backgroundColor = "#e9ecef";
			}

			// Add click listener to the list item itself to show messages
			li.addEventListener("click", () => {
				selectedThreadId = thread.id;
				renderMessageView(); // Update message view
				// Update styles for all items to remove selection highlight
				document.querySelectorAll("#thread-list li").forEach((item) => {
					item.style.backgroundColor = "";
				});
				// Highlight the clicked item
				li.style.backgroundColor = "#e9ecef";
			});

			threadList.appendChild(li);
		});
	}

	function renderMessageView() {
		if (!messageView || !messagesTitle) return;

		const thread = selectedThreadId
			? (currentData.threads || []).find((t) => t.id === selectedThreadId)
			: null;

		if (thread) {
			// Check if thread was found
			messagesTitle.textContent = `Messages: ${
				thread.title || `Thread ${selectedThreadId}`
			}`;
			messageView.innerHTML = "";

			if (thread.messages && thread.messages.length > 0) {
				thread.messages.forEach((msg) => {
					const msgDiv = document.createElement("div");
					msgDiv.classList.add("message");
					const sender = (currentData.agents || []).find(
						(a) => a.id === msg.sender_id
					);
					const senderName = sender ? sender.name : msg.sender_id;
					msgDiv.innerHTML = `
                        <span class="sender">${senderName}:</span>
                        <span>${msg.content}</span>
                        <span class="timestamp">${new Date(
													msg.timestamp
												).toLocaleString()}</span>
                        ${
													msg.urgent
														? '<span style="color:red; margin-left: 5px;">(Urgent)</span>'
														: ""
												}
                    `;
					messageView.appendChild(msgDiv);
				});
				messageView.scrollTop = messageView.scrollHeight;
			} else {
				messageView.innerHTML = "<p>No messages in this thread yet.</p>";
			}
		} else {
			messagesTitle.textContent = "Messages";
			messageView.innerHTML = "<p>Select a thread to view messages.</p>";
		}
	}

	// --- Helper to display prepared commands ---
	function prepareAndShowCommand(toolName, args) {
		if (!broadcastStatus) return;

		const commandData = {
			server_name: "team-communications", // Assuming these tools are on this server
			tool_name: toolName,
			arguments: args,
		};

		broadcastStatus.innerHTML = `
            <h4>Prepared MCP Command:</h4>
            <pre>${JSON.stringify(commandData, null, 2)}</pre>
            <button class="copy-btn">Copy Command</button>
        `;
		broadcastStatus.style.color = "black";

		const copyBtn = broadcastStatus.querySelector(".copy-btn");
		if (copyBtn) {
			copyBtn.onclick = () => {
				navigator.clipboard
					.writeText(JSON.stringify(commandData, null, 2))
					.then(() => {
						copyBtn.textContent = "Copied!";
						setTimeout(() => {
							copyBtn.textContent = "Copy Command";
						}, 2000);
					})
					.catch((err) => console.error("Failed to copy command:", err));
			};
		}
		setTimeout(() => {
			// Clear only if it hasn't been replaced by another message/command
			if (broadcastStatus.innerHTML.includes("Prepared MCP Command")) {
				broadcastStatus.innerHTML = "";
			}
		}, 15000); // Clear after 15 seconds
	}

	// --- Start Project Logic ---
	async function startProject() {
		if (
			!startProjectNameInput ||
			!startProjectDescInput ||
			!startMethodologyInput ||
			!startTeamStructureInput ||
			!startProjectBtn ||
			!startProjectStatusDiv
		)
			return;

		const projectName = startProjectNameInput.value.trim();
		const projectDesc = startProjectDescInput.value.trim();
		const methodology = startMethodologyInput.value.trim();
		const teamStructure = startTeamStructureInput.value.trim();

		if (!projectName || !projectDesc) {
			startProjectStatusDiv.textContent =
				"Project Name and Description are required.";
			startProjectStatusDiv.style.color = "red";
			return;
		}

		startProjectBtn.disabled = true;
		startProjectStatusDiv.textContent = "Preparing project command..."; // Updated message
		startProjectStatusDiv.style.color = "orange";

		try {
			// Prepare the command structure
			const commandData = {
				server_name: "team-communications", // Target server
				tool_name: "create_project", // Target tool
				arguments: {
					// Arguments for the tool
					name: projectName,
					description: projectDesc,
					...(methodology && { methodology: methodology }), // Conditionally add methodology
					...(team_structure && { team_structure: team_structure }), // Conditionally add team structure
				},
			};

			// Display prepared command instead of making the request directly
			startProjectStatusDiv.innerHTML = `<h4>Project Creation Command Prepared:</h4><pre>${JSON.stringify(
				commandData,
				null,
				2
			)}</pre><button class="copy-btn">Copy Command</button>`;
			startProjectStatusDiv.style.color = "blue"; // Indicate ready to copy

			const copyBtn = startProjectStatusDiv.querySelector(".copy-btn");
			if (copyBtn) {
				copyBtn.onclick = () => {
					navigator.clipboard
						.writeText(JSON.stringify(commandData, null, 2))
						.then(() => {
							copyBtn.textContent = "Copied!";
							// Optionally clear after a delay
							setTimeout(() => {
								if (
									startProjectStatusDiv.textContent?.startsWith(
										"Project Creation Command Prepared"
									)
								) {
									startProjectStatusDiv.textContent = "";
								}
							}, 5000);
						})
						.catch((err) => {
							console.error("Failed to copy command:", err);
							startProjectStatusDiv.textContent = "Error copying command!";
							startProjectStatusDiv.style.color = "red";
						});
				};
			}

			// Clear input fields after preparing command
			startProjectNameInput.value = "";
			startProjectDescInput.value = "";
			startMethodologyInput.value = "";
			startTeamStructureInput.value = "";
		} catch (error) {
			// Use general error type
			console.error("Error preparing project command:", error);
			startProjectStatusDiv.textContent = `Error: ${error.message}`;
			startProjectStatusDiv.style.color = "red";
		} finally {
			startProjectBtn.disabled = false;
			// Auto-clear status after a delay
			setTimeout(() => {
				if (
					startProjectStatusDiv &&
					(startProjectStatusDiv.textContent?.startsWith("Project") ||
						startProjectStatusDiv.textContent?.startsWith("Error:"))
				) {
					startProjectStatusDiv.textContent = "";
				}
			}, 15000); // Increased timeout for user to copy
		}
	}

	// --- Broadcast Logic ---
	async function sendBroadcast() {
		if (
			!broadcastContent ||
			!sendBroadcastBtn ||
			!broadcastStatus ||
			!broadcastUrgent
		)
			return;

		const content = broadcastContent.value.trim();
		const isUrgent = broadcastUrgent.checked; // Check if checkbox is checked

		if (!content) {
			broadcastStatus.textContent = "Message content cannot be empty.";
			broadcastStatus.style.color = "red";
