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
	const cyContainer = document.getElementById("cy-agent-graph");
	const cyWorkflowContainer = document.getElementById("cy-workflow-graph");
	const workflowStepDetailsContainer = document.getElementById(
		"workflow-step-details"
	);

    // Start Project Panel Elements (Updated)
    const startProjectNameInput = document.getElementById('setup-project-name');
    const startProjectDescInput = document.getElementById('setup-project-desc');
    const startMethodologyInput = document.getElementById('setup-methodology'); // New
    const startTeamStructureInput = document.getElementById('setup-team-structure'); // New
    const startProjectBtn = document.getElementById('start-project-btn'); // Updated ID
    const startProjectStatusDiv = document.getElementById('start-project-status'); // Updated ID

	let currentData = {
		agents: [],
		threads: {},
		workflows: {},
		projects: {},
		goals: {},
	}; // Store fetched data, initialize all
	let selectedThreadId = null;
	let selectedWorkflowId = null; // <-- Keep track of selected workflow
	let cy = null; // Agent graph instance
	let cyWorkflow = null; // Workflow graph instance
	let tooltip = null; // Tooltip element (shared for both graphs)
	const API_ENDPOINT = "/api/dashboard-data";
	const BROADCAST_ENDPOINT = "/api/broadcast";
    const START_PROJECT_ENDPOINT = "/api/start-project"; // New endpoint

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
			if (agentList)
				agentList.innerHTML = `<li>Error loading agents: ${error.message}</li>`;
			if (threadList)
				threadList.innerHTML = `<li>Error loading threads: ${error.message}</li>`;
            if (workflowList)
                workflowList.innerHTML = `<li>Error loading workflows: ${error.message}</li>`;
            if (projectList)
                projectList.innerHTML = `<li>Error loading projects: ${error.message}</li>`;
            if (goalList)
                goalList.innerHTML = `<li>Error loading goals: ${error.message}</li>`;
			if (messageView)
				messageView.innerHTML = `<p>Error loading data: ${error.message}. Please check server logs.</p>`;
		}
	}

	function renderDashboard() {
		renderAgentList();
		renderThreadList();
		renderWorkflowList();
		renderProjectList();
		renderGoalList();
		renderMessageView();
		renderAgentGraph();
		renderWorkflowGraph();
		renderWorkflowDetails(); // <-- Call step details render function
	}

	function renderAgentList() {
		if (!agentList) return;
		agentList.innerHTML = "";
		(currentData.agents || []).forEach((agent) => {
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

		const projects = currentData.projects
			? Object.values(currentData.projects)
			: [];

		if (projects.length === 0) {
			projectList.innerHTML = "<li>No projects defined yet.</li>";
			return;
		}

		// Sort projects, e.g., by creation date or status
		projects.sort((a, b) =>
			(a.created_at || "").localeCompare(b.created_at || "")
		);

		projects.forEach((project) => {
			const li = document.createElement("li");
			const statusClass = `status-${project.status || "planning"}`;
			const goalCount = project.goal_ids?.length || 0;

			// Basic project info
			const projectInfo = document.createElement("div");
			projectInfo.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${
				project.status || "planning"
			}"></span>
                <strong>${project.name || project.id}</strong> 
                <span style="font-size: 0.8em; color: #666;">(${goalCount} goal${
				goalCount !== 1 ? "s" : ""
			})</span>
                <div class="project-details" style="font-size: 0.85em; color: #555; margin-left: 18px; margin-top: 4px;">
                    <small>ID: ${project.id}</small><br>
                    ${
											project.lead_agent_id
												? `<small>Lead: ${project.lead_agent_id}</small><br>`
												: ""
										}
                    ${
											project.description
												? `<small title="${
														project.description
												  }">Desc: ${project.description.substring(
														0,
														40
												  )}...</small><br>`
												: ""
										}
                    <small>Created: ${
											project.created_at
												? new Date(project.created_at).toLocaleDateString()
												: "N/A"
										}</small>
                </div>
            `;
			li.appendChild(projectInfo);

			// Add button container
			const buttonContainer = document.createElement("div");
			buttonContainer.style.marginTop = "5px";

			// Details Button
			const detailsBtn = document.createElement("button");
			detailsBtn.textContent = "...";
			detailsBtn.title = "Prepare Get Project Details Command";
			detailsBtn.style.padding = "1px 4px";
			detailsBtn.style.fontSize = "0.8em";
			detailsBtn.onclick = (e) => {
				e.stopPropagation();
				prepareAndShowCommand("get_project_details", {
					project_id: project.id,
				});
			};
			buttonContainer.appendChild(detailsBtn);

			// TODO: Add buttons for other project actions (update status, assign lead, etc.)

			li.appendChild(buttonContainer);
			projectList.appendChild(li);
		});
	}

	function renderGoalList() {
		if (!goalList) return;
		goalList.innerHTML = ""; // Clear previous list

		const goals = currentData.goals ? Object.values(currentData.goals) : [];

		if (goals.length === 0) {
			goalList.innerHTML = "<li>No goals defined yet.</li>";
			return;
		}

		goals.forEach((goal) => {
			const li = document.createElement("li");
			const statusClass = `status-${goal.status || "backlog"}`;
			const workflowCount = goal.workflow_ids?.length || 0;

			li.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${
				goal.status || "backlog"
			}"></span>
                <strong>${goal.name || goal.id}</strong> 
                <span style="font-size: 0.8em; color: #666;">(${workflowCount} workflow${
				workflowCount !== 1 ? "s" : ""
			})</span>
                 <div class="goal-details" style="font-size: 0.85em; color: #555; margin-left: 18px; margin-top: 4px;">
                    <small>ID: ${goal.id}</small><br>
                    ${
											goal.parent_project_id
												? `<small>Project: ${goal.parent_project_id}</small><br>`
												: ""
										}
                    ${
											goal.description
												? `<small title="${
														goal.description
												  }">Desc: ${goal.description.substring(
														0,
														40
												  )}...</small><br>`
												: ""
										}
                 </div>
            `;
			// Add button to get details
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
			li.querySelector(".goal-details").appendChild(detailsBtn); // Append button to details div

			goalList.appendChild(li);
		});
	}

	// --- NEW: Workflow Step Details Rendering ---
	function renderWorkflowDetails() {
		if (!workflowStepDetailsContainer) return;

		const selectedWorkflow = selectedWorkflowId
			? currentData.workflows?.[selectedWorkflowId]
			: null;

		if (
			!selectedWorkflow ||
			!selectedWorkflow.steps ||
			selectedWorkflow.steps.length === 0
		) {
			workflowStepDetailsContainer.innerHTML =
				"<p>Select a workflow from the list to see details.</p>";
			return;
		}

		workflowStepDetailsContainer.innerHTML = ""; // Clear previous details
		const list = document.createElement("ul");
		list.style.listStyle = "none";
		list.style.padding = "0";
		list.style.fontSize = "0.9em";

		selectedWorkflow.steps.forEach((step) => {
			const li = document.createElement("li");
			li.style.marginBottom = "8px";
			li.style.paddingBottom = "8px";
			li.style.borderBottom = "1px dashed #eee";
			const statusClass = `status-${step.status || "pending"}`;

			li.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${
				step.status || "pending"
			}"></span>
                <strong>${step.step_id}:</strong> ${step.description} <br>
                <small style="margin-left: 20px;">
                    ${
											step.assigned_agent_id
												? `Assigned Agent: ${step.assigned_agent_id}<br>`
												: ""
										}
                    ${
											step.assigned_role
												? `Assigned Role: ${step.assigned_role}<br>`
												: ""
										}
                    ${
											step.depends_on && step.depends_on.length > 0
												? `Depends On: ${step.depends_on.join(", ")}<br>`
												: ""
										}
                    ${step.tool_to_call ? `Tool: ${step.tool_to_call}<br>` : ""}
                    ${
											step.external_task_id
												? `External Task: ${step.external_task_id}<br>`
												: ""
										}
                    ${
											step.error
												? `<span style="color:red;">Error: ${step.error}</span><br>`
												: ""
										}
                    ${
											step.result
												? `Result: ${JSON.stringify(step.result).substring(
														0,
														50
												  )}...<br>`
												: ""
										}
                </small>
            `;
			list.appendChild(li);
		});
		workflowStepDetailsContainer.appendChild(list);
	}

    function renderWorkflowGraph() {
        if (typeof cytoscape === "undefined") {
            console.error(
                "Cytoscape library not loaded yet. Skipping workflow graph rendering."
            );
            if (cyWorkflowContainer)
                cyWorkflowContainer.innerHTML =
                    '<p style="color: red;">Error: Graph library (Cytoscape) not loaded.</p>';
            return;
        }
        if (!cyWorkflowContainer) return;

        const selectedWorkflow = selectedWorkflowId
            ? currentData.workflows?.[selectedWorkflowId]
            : null;

        if (!selectedWorkflow || !selectedWorkflow.steps) {
            cyWorkflowContainer.innerHTML =
                "<p>Select a workflow to view its graph.</p>";
            if (cyWorkflow) {
                cyWorkflow.destroy();
                cyWorkflow = null;
            }
            return;
        }

        const elements = [];
        selectedWorkflow.steps.forEach((step) => {
            elements.push({
                data: {
                    id: step.step_id,
                    label: `${step.step_id}\n(${step.status || "pending"})`,
                    status: step.status || "pending",
                    details: step, // Store full step details
                },
            });
            (step.depends_on || []).forEach((depId) => {
                elements.push({
                    data: {
                        id: `${depId}->${step.step_id}`,
                        source: depId,
                        target: step.step_id,
                    },
                });
            });
        });

        if (!cyWorkflow) {
            cyWorkflow = cytoscape({
                container: cyWorkflowContainer,
                elements: elements,
                style: [
                    {
                        selector: "node",
                        style: {
                            "background-color": (ele) => {
                                switch (ele.data("status")) {
                                    case "completed":
                                        return "#90ee90"; // LightGreen
                                    case "in_progress":
                                        return "#add8e6"; // LightBlue
                                    case "failed":
                                        return "#ffcccb"; // LightPink/Red
                                    case "pending":
                                        return "#d3d3d3"; // LightGray
                                    default:
                                        return "#808080"; // Gray
                                }
                            },
                            label: "data(label)",
                            "font-size": "9px",
                            "text-valign": "center",
                            "text-halign": "center",
                            "text-wrap": "wrap",
                            "text-max-width": "60px",
                            width: "70px",
                            height: "40px",
                            shape: "round-rectangle",
                        },
                    },
                    {
                        selector: "edge",
                        style: {
                            width: 1.5,
                            "line-color": "#ccc",
                            "target-arrow-color": "#ccc",
                            "target-arrow-shape": "triangle",
                            "curve-style": "bezier",
                        },
                    },
                ],
                layout: {
                    name: "dagre", // Directed graph layout
                    rankDir: "LR", // Left-to-right flow
                    spacingFactor: 1.2,
                },
            });

            // Tooltip logic for workflow graph nodes should be inside the initialization block
            // Create tooltip element if it doesn't exist (shared between graphs)
            if (!tooltip) {
                tooltip = document.createElement('div');
                tooltip.id = 'cy-tooltip';
                tooltip.style.position = 'absolute';
                tooltip.style.display = 'none';
                tooltip.style.padding = '10px';
                tooltip.style.background = 'rgba(0, 0, 0, 0.7)';
                tooltip.style.color = 'white';
                tooltip.style.border = '1px solid #ccc';
                tooltip.style.borderRadius = '4px';
                tooltip.style.fontSize = '12px';
                tooltip.style.pointerEvents = 'none'; // Important!
                document.body.appendChild(tooltip);
            }

            // Add tooltip event listeners specifically for cyWorkflow
            cyWorkflow.on('mouseover', 'node', function(event) {
                if (!tooltip) return;
                const node = event.target;
                const step = node.data('details'); // Assuming step data is stored
                const pos = node.renderedPosition();
                if (!step) return;

                tooltip.innerHTML = `
                    <strong>Step: ${step.step_id || 'N/A'}</strong><br>
                    Status: ${step.status || 'pending'}<br>
                    Desc: ${step.description?.substring(0, 50) || 'N/A'}...<br>
                    ${step.assigned_agent_id ? `Agent: ${step.assigned_agent_id}<br>` : ''}
                    ${step.assigned_role ? `Role: ${step.assigned_role}<br>` : ''}
                    ${step.error ? `<span style="color:red;">Error: ${step.error}</span>` : ''}
                `;
                tooltip.style.left = pos.x + 15 + 'px';
                tooltip.style.top = pos.y + 15 + 'px';
                tooltip.style.display = 'block';
            });

            cyWorkflow.on('mouseout', 'node', function(event) {
                if (tooltip) tooltip.style.display = 'none';
            });

            cyWorkflow.on('position', 'node', function(event) {
                if (tooltip && tooltip.style.display === 'block') {
                    const node = event.target;
                     const pos = node.renderedPosition();
                     tooltip.style.left = pos.x + 15 + 'px';
                     tooltip.style.top = pos.y + 15 + 'px';
                 }
            });
        } else {
             // Update existing workflow graph
            cyWorkflow.elements().remove();
            cyWorkflow.add(elements);
            cyWorkflow.layout({ name: 'dagre', rankDir: 'LR', spacingFactor: 1.2 }).run();
        }
    }


    function renderAgentGraph() {
        // Check if Cytoscape is loaded
        if (typeof cytoscape === 'undefined') {
            console.error('Cytoscape library not loaded yet. Skipping graph rendering.');
            if (cyContainer) cyContainer.innerHTML = '<p style="color: red;">Error: Graph library (Cytoscape) not loaded.</p>';
            return; 
        }
        
        if (!cyContainer || !currentData.agents || !currentData.threads) return;

        const elements = [];
        const agentNodes = currentData.agents.map(agent => ({
            data: { 
                id: agent.id, 
                label: agent.name || agent.id, 
                status: agent.status || 'offline',
                // Store full agent data for tooltip
                details: agent 
            }
        }));
        elements.push(...agentNodes);

        // Create edges based on shared threads
        const edges = new Set(); // Use a Set to avoid duplicate edges
        Object.values(currentData.threads || {}).forEach(thread => {
            const participants = thread.participants || [];
            for (let i = 0; i < participants.length; i++) {
                for (let j = i + 1; j < participants.length; j++) {
                    const source = participants[i];
                    const target = participants[j];
                    // Create a unique edge ID regardless of source/target order
                    const edgeId = [source, target].sort().join('-'); 
                    if (!edges.has(edgeId)) {
                        elements.push({ data: { id: edgeId, source: source, target: target } });
                        edges.add(edgeId);
                    }
                }
            }
        });

        // Initialize or update Cytoscape
        if (!cy) {
            cy = cytoscape({
                container: cyContainer,
                elements: elements,
                style: [
                    {
                        selector: 'node',
                        style: {
                            'background-color': (ele) => {
                                switch (ele.data('status')) {
                                    case 'online': return '#90ee90'; // LightGreen
                                    case 'idle': return '#add8e6'; // LightBlue
                                    case 'busy': return '#ffa500'; // Orange
                                    case 'offline': return '#d3d3d3'; // LightGray
                                    default: return '#808080'; // Gray
                                }
                            },
                            'label': 'data(label)',
                            'font-size': '10px',
                            'text-valign': 'bottom',
                            'text-halign': 'center',
                            'text-margin-y': '4px',
                            'width': '30px',
                            'height': '30px'
                        }
                    },
                    {
                        selector: 'edge',
                        style: {
                            'width': 1,
                            'line-color': '#ccc',
                            'curve-style': 'bezier'
                        }
                    }
                ],
                layout: {
                    name: 'cose', // Concentric layout is good for networks
                    animate: false,
                    padding: 30
                }
            });

            // Create tooltip element
            tooltip = document.createElement('div');
            tooltip.id = 'cy-tooltip';
            tooltip.style.position = 'absolute';
            tooltip.style.display = 'none';
            tooltip.style.padding = '10px';
            tooltip.style.background = 'rgba(0, 0, 0, 0.7)';
            tooltip.style.color = 'white';
            tooltip.style.border = '1px solid #ccc';
            tooltip.style.borderRadius = '4px';
            tooltip.style.fontSize = '12px';
            tooltip.style.pointerEvents = 'none'; // Important!
            document.body.appendChild(tooltip);

            // Hover events for tooltip
            cy.on('mouseover', 'node', function(event){
                const node = event.target;
                const agent = node.data('details');
                const pos = event.renderedPosition;

                tooltip.innerHTML = `
                    <strong>${agent.name || agent.id}</strong><br>
                    Status: ${agent.status || 'offline'}<br>
                    Role: ${agent.role || 'N/A'}<br>
                    Task: ${agent.current_task || 'Idle'} ${agent.status === 'busy' && agent.progress_metric !== undefined && agent.progress_metric !== null ? `(${(agent.progress_metric * 100).toFixed(0)}%)` : ''}<br>
                    Last Heartbeat: ${agent.last_heartbeat ? new Date(agent.last_heartbeat).toLocaleTimeString() : 'Never'}
                `;
                tooltip.style.left = pos.x + 15 + 'px';
                tooltip.style.top = pos.y + 15 + 'px';
                tooltip.style.display = 'block';
            });

            cy.on('mouseout', 'node', function(event){
                tooltip.style.display = 'none';
            });
             cy.on('position', 'node', function(event){
                 // Update tooltip position if node moves while hovered (e.g., during layout)
                 if (tooltip.style.display === 'block') {
                     const node = event.target;
                     const pos = node.renderedPosition();
                     tooltip.style.left = pos.x + 15 + 'px';
                     tooltip.style.top = pos.y + 15 + 'px';
                 }
            });


        } else {
            // Update existing graph
            cy.elements().remove(); // Clear old elements
            cy.add(elements);     // Add new elements
            cy.layout({ name: 'cose', animate: true, padding: 30 }).run(); // Re-run layout
        }
    }


    function renderWorkflowList() {
        if (!workflowList) return;
        workflowList.innerHTML = ''; // Clear previous list
        
        // Workflows data is now an object, not an array from the API
        const workflows = currentData.workflows ? Object.values(currentData.workflows) : [];

        if (workflows.length === 0) {
            workflowList.innerHTML = '<li>No workflows defined yet.</li>';
            return;
        }

        workflows.forEach(workflow => {
            const li = document.createElement('li');
            const statusClass = `status-${workflow.status || 'pending'}`; 
            const stepCount = workflow.steps?.length || 0; // Calculate step count

            // Find linked goal/project (assuming steps might have these IDs)
            let linkedGoalId = null;
            let linkedProjectId = null;
            if (workflow.steps && workflow.steps.length > 0) {
                 linkedGoalId = workflow.steps[0].goal_id; // Simplistic: take from first step
                 linkedProjectId = workflow.steps[0].project_id; 
            }

            const workflowHeader = document.createElement('div');
            workflowHeader.style.display = 'flex';
            workflowHeader.style.justifyContent = 'space-between';
            workflowHeader.style.alignItems = 'center';
            workflowHeader.style.cursor = 'pointer'; // Make header clickable
            workflowHeader.onclick = () => {
                selectedWorkflowId = workflow.id; 
                renderWorkflowGraph(); 
                renderWorkflowDetails(); // <-- Also render details on click
                 document.querySelectorAll('#workflow-list li').forEach(item => {
                    item.style.fontWeight = 'normal';
                    item.style.backgroundColor = ''; 
                });
                li.style.fontWeight = 'bold';
                li.style.backgroundColor = '#e9ecef'; 
            };


            const titleSpan = document.createElement('span');
             titleSpan.innerHTML = `
                <span class="status-indicator ${statusClass}" title="${workflow.status || 'pending'}"></span>
                <strong>${workflow.name || workflow.id}</strong> 
                <span style="font-size: 0.8em; color: #666;">(${stepCount} step${stepCount !== 1 ? 's' : ''})</span>
                ${linkedGoalId ? `<span style="font-size: 0.7em; color: #888; margin-left: 5px;">(Goal: ${linkedGoalId})</span>` : ''}
                ${linkedProjectId ? `<span style="font-size: 0.7em; color: #888; margin-left: 5px;">(Project: ${linkedProjectId})</span>` : ''}
            `;
            
            const buttonContainer = document.createElement('span');
            buttonContainer.style.marginLeft = '10px';

            const detailsBtn = document.createElement('button');
            detailsBtn.textContent = '...'; 
            detailsBtn.title = 'Get Workflow Details';
            detailsBtn.style.padding = '1px 4px';
            detailsBtn.style.fontSize = '0.8em';
            detailsBtn.onclick = (e) => {
                e.stopPropagation(); 
                prepareAndShowCommand('get_workflow_details', { workflow_id: workflow.id });
            };

             const executeBtn = document.createElement('button');
            executeBtn.textContent = '▶'; // Play symbol
            executeBtn.title = 'Prepare Execute Workflow Command';
            executeBtn.style.padding = '1px 4px';
            executeBtn.style.fontSize = '0.8em';
            executeBtn.style.marginLeft = '3px';
            executeBtn.onclick = (e) => {
                e.stopPropagation(); 
                prepareAndShowCommand('execute_workflow', { 
                    workflow_id: workflow.id, 
                    triggering_agent_id: 'dashboard-user' // Or prompt for agent ID?
                });
            };
            
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = '🗑️'; // Trash can emoji
            deleteBtn.title = 'Prepare Delete Workflow Command';
            deleteBtn.style.padding = '1px 4px';
            deleteBtn.style.fontSize = '0.8em';
            deleteBtn.style.marginLeft = '3px';
            deleteBtn.onclick = (e) => {
                e.stopPropagation(); 
                 if (confirm(`Are you sure you want to prepare the command to delete workflow "${workflow.name || workflow.id}"?`)) {
                    prepareAndShowCommand('delete_workflow', { 
                        workflow_id: workflow.id, 
                        requesting_agent_id: 'dashboard-user' // Needs actual creator ID usually
                    });
                }
            };


            buttonContainer.appendChild(detailsBtn);
            buttonContainer.appendChild(executeBtn);
            buttonContainer.appendChild(deleteBtn);

            workflowHeader.appendChild(titleSpan);
            workflowHeader.appendChild(buttonContainer);

            li.appendChild(workflowHeader);
             // Apply highlighting if this is the selected workflow
            if (workflow.id === selectedWorkflowId) {
                 li.style.fontWeight = 'bold';
                 li.style.backgroundColor = '#e9ecef';
            }
            workflowList.appendChild(li);
        });
    }


    function renderThreadList() {
        if (!threadList) return;
        threadList.innerHTML = ''; 
        Object.entries(currentData.threads || {}).forEach(([threadId, thread]) => { 
            const li = document.createElement('li');
            const participantCount = thread.participants?.length || 0;
            
            const threadHeader = document.createElement('div');
            threadHeader.style.display = 'flex';
            threadHeader.style.justifyContent = 'space-between';
            threadHeader.style.alignItems = 'center';

            const titleSpan = document.createElement('span');
            titleSpan.innerHTML = `
                ${thread.title || `Thread ${threadId}`} 
                <span style="font-size: 0.8em; color: #666;">(${participantCount} participant${participantCount !== 1 ? 's' : ''})</span>
            `;
            titleSpan.style.cursor = 'pointer'; 
            titleSpan.onclick = () => { 
                selectedThreadId = threadId;
                renderMessageView();
                document.querySelectorAll('#thread-list li').forEach(item => {
                    item.style.fontWeight = 'normal';
                    item.style.backgroundColor = ''; 
                });
                li.style.fontWeight = 'bold';
                li.style.backgroundColor = '#e9ecef'; 
            };

            const buttonContainer = document.createElement('span');
            buttonContainer.style.marginLeft = '10px';

            const detailsBtn = document.createElement('button');
            detailsBtn.textContent = '...'; 
            detailsBtn.title = 'Get Thread Details';
            detailsBtn.style.padding = '1px 4px';
            detailsBtn.style.fontSize = '0.8em';
            detailsBtn.onclick = (e) => {
                e.stopPropagation(); 
                prepareAndShowCommand('get_thread_details', { thread_id: threadId });
            };
            
            const addBtn = document.createElement('button');
            addBtn.textContent = '+';
            addBtn.title = 'Prepare Add Participant Command';
            addBtn.style.padding = '1px 4px';
            addBtn.style.fontSize = '0.8em';
            addBtn.style.marginLeft = '3px';
             addBtn.onclick = (e) => {
                e.stopPropagation(); 
                const agentToAdd = prompt("Enter Agent ID to add:"); 
                if (agentToAdd) {
                     prepareAndShowCommand('add_participant_to_thread', { 
                         thread_id: threadId, 
                         agent_id_to_add: agentToAdd, 
                         inviting_agent_id: 'dashboard-user' 
                     });
                }
            };

            const removeBtn = document.createElement('button');
            removeBtn.textContent = '-';
            removeBtn.title = 'Prepare Remove Participant Command';
            removeBtn.style.padding = '1px 4px';
            removeBtn.style.fontSize = '0.8em';
            removeBtn.style.marginLeft = '3px';
            removeBtn.onclick = (e) => {
                e.stopPropagation(); 
                const agentToRemove = prompt("Enter Agent ID to remove:"); 
                 if (agentToRemove) {
                    prepareAndShowCommand('remove_participant_from_thread', { 
                        thread_id: threadId, 
                        agent_id_to_remove: agentToRemove, 
                        removing_agent_id: 'dashboard-user' 
                    });
                }
            };

            buttonContainer.appendChild(detailsBtn);
            buttonContainer.appendChild(addBtn);
            buttonContainer.appendChild(removeBtn);
            
            threadHeader.appendChild(titleSpan);
            threadHeader.appendChild(buttonContainer);
            
            li.dataset.threadId = threadId; 
            li.appendChild(threadHeader); 
            
            // Apply highlighting if this is the selected thread
            if (threadId === selectedThreadId) {
                 li.style.fontWeight = 'bold';
                 li.style.backgroundColor = '#e9ecef';
            }

            threadList.appendChild(li);
        });
    }

    function renderMessageView() {
        if (!messageView || !messagesTitle) return;

        if (selectedThreadId && currentData.threads && currentData.threads[selectedThreadId]) { // Check if threads exist
            const thread = currentData.threads[selectedThreadId];
            messagesTitle.textContent = `Messages: ${thread.title || `Thread ${selectedThreadId}`}`;
            messageView.innerHTML = ''; 

            if (thread.messages && thread.messages.length > 0) {
                thread.messages.forEach(msg => {
                    const msgDiv = document.createElement('div');
                    msgDiv.classList.add('message');
                    const sender = (currentData.agents || []).find(a => a.id === msg.sender_id);
                    const senderName = sender ? sender.name : msg.sender_id;
                    msgDiv.innerHTML = `
                        <span class="sender">${senderName}:</span>
                        <span>${msg.content}</span>
                        <span class="timestamp">${new Date(msg.timestamp).toLocaleString()}</span>
                        ${msg.urgent ? '<span style="color:red; margin-left: 5px;">(Urgent)</span>' : ''}
                    `;
                    messageView.appendChild(msgDiv);
                });
                messageView.scrollTop = messageView.scrollHeight;
            } else {
                messageView.innerHTML = '<p>No messages in this thread yet.</p>';
            }
        } else {
            messagesTitle.textContent = 'Messages';
            messageView.innerHTML = '<p>Select a thread to view messages.</p>';
        }
    }

    // --- Helper to display prepared commands ---
    function prepareAndShowCommand(toolName, args) {
        if (!broadcastStatus) return;

        const commandData = {
            server_name: "team-communications", // Assuming these tools are on this server
            tool_name: toolName,
            arguments: args
        };

        broadcastStatus.innerHTML = `
            <h4>Prepared MCP Command:</h4>
            <pre>${JSON.stringify(commandData, null, 2)}</pre>
            <button class="copy-btn">Copy Command</button>
        `;
        broadcastStatus.style.color = 'black';

        const copyBtn = broadcastStatus.querySelector('.copy-btn');
        if (copyBtn) {
            copyBtn.onclick = () => {
                navigator.clipboard.writeText(JSON.stringify(commandData, null, 2))
                    .then(() => {
                        copyBtn.textContent = 'Copied!';
                        setTimeout(() => { copyBtn.textContent = 'Copy Command'; }, 2000);
                    })
                    .catch(err => console.error('Failed to copy command:', err));
            };
        }
         setTimeout(() => {
            if (broadcastStatus && broadcastStatus.textContent?.startsWith('Prepared MCP Command')) {
                 broadcastStatus.innerHTML = '';
            }
        }, 15000); // Clear after 15 seconds
    }

    // --- Start Project Logic ---
    async function startProject() {
        if (!startProjectNameInput || !startProjectDescInput || !startMethodologyInput || !startTeamStructureInput || !startProjectBtn || !startProjectStatusDiv) return;

        const projectName = startProjectNameInput.value.trim();
        const projectDesc = startProjectDescInput.value.trim();
        const methodology = startMethodologyInput.value.trim();
        const teamStructure = startTeamStructureInput.value.trim();

        if (!projectName || !projectDesc) {
            startProjectStatusDiv.textContent = 'Project Name and Description are required.';
            startProjectStatusDiv.style.color = 'red';
            return;
        }

        startProjectBtn.disabled = true;
        startProjectStatusDiv.textContent = 'Starting project...';
        startProjectStatusDiv.style.color = 'orange';

        try {
            const response = await fetch(START_PROJECT_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: projectName,
                    description: projectDesc,
                    methodology: methodology || undefined, // Send only if provided
                    team_structure: teamStructure || undefined // Send only if provided
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || `HTTP error! status: ${response.status}`);
            }

            startProjectStatusDiv.textContent = `Project "${result.project.name}" (ID: ${result.project.id}) started successfully!`;
            startProjectStatusDiv.style.color = 'green';
            // Clear inputs after success
            startProjectNameInput.value = '';
            startProjectDescInput.value = '';
            startMethodologyInput.value = '';
            startTeamStructureInput.value = '';
            fetchData(); // Refresh dashboard data
        } catch (error) {
            console.error('Error starting project:', error);
            startProjectStatusDiv.textContent = `Error: ${error.message}`;
            startProjectStatusDiv.style.color = 'red';
        } finally {
            startProjectBtn.disabled = false;
             setTimeout(() => {
                 if (startProjectStatusDiv && (startProjectStatusDiv.textContent?.startsWith('Project') || startProjectStatusDiv.textContent?.startsWith('Error:'))) {
                     startProjectStatusDiv.textContent = '';
                 }
            }, 7000); // Clear status after 7 seconds
        }
    }

     if (startProjectBtn) {
        startProjectBtn.addEventListener('click', startProject);
    }


    // --- Broadcast Logic ---
    async function sendBroadcast() {
        if (!broadcastContent || !sendBroadcastBtn || !broadcastStatus || !broadcastUrgent) return;

        const content = broadcastContent.value.trim();
        const isUrgent = broadcastUrgent.checked; // Check if checkbox is checked

        if (!content) {
            broadcastStatus.textContent = 'Message content cannot be empty.';
            broadcastStatus.style.color = 'red';
            return;
        }

        sendBroadcastBtn.disabled = true;
        broadcastStatus.textContent = 'Sending broadcast...';
        broadcastStatus.style.color = 'orange';

        try {
            const response = await fetch(BROADCAST_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    content: content, 
                    sender_id: 'dashboard-broadcaster', // Hardcoded sender for now
                    urgent: isUrgent // Include urgent flag
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || `HTTP error! status: ${response.status}`);
            }

            // Display prepared command instead of just success message
            if (result.mcpCommand) {
                broadcastStatus.innerHTML = `<h4>Broadcast prepared (copy command below):</h4>`;
                const commandPre = document.createElement('pre');
                commandPre.textContent = JSON.stringify(result.mcpCommand, null, 2);
                const copyButton = document.createElement('button');
                copyButton.textContent = 'Copy Command';
                copyButton.style.marginLeft = '10px';
                copyButton.style.padding = '2px 5px';
                copyButton.style.fontSize = '0.8em';
                copyButton.onclick = () => {
                    navigator.clipboard.writeText(JSON.stringify(result.mcpCommand, null, 2))
                        .then(() => {
                            copyButton.textContent = 'Copied!';
                            setTimeout(() => { copyButton.textContent = 'Copy Command'; }, 2000);
                        })
                        .catch(err => console.error('Failed to copy command:', err));
                };

                broadcastStatus.appendChild(commandPre);
                broadcastStatus.appendChild(copyButton); 
            }
            broadcastStatus.style.color = 'green';
            broadcastContent.value = ''; 
            broadcastUrgent.checked = false; // Reset checkbox
            // fetchData(); // Optionally refresh
        } catch (error) { 
            console.error('Error sending broadcast:', error);
            broadcastStatus.textContent = `Error: ${error.message}`;
            broadcastStatus.style.color = 'red';
        } finally {
            sendBroadcastBtn.disabled = false;
            setTimeout(() => {
                 // Clear only if it hasn't been replaced by another message/command
                if (broadcastStatus && broadcastStatus.textContent?.startsWith('Broadcast prepared') || broadcastStatus.textContent?.startsWith('Error:')) {
                     broadcastStatus.textContent = '';
                }
            }, 5000);
        }
    }

    if (sendBroadcastBtn) {
        sendBroadcastBtn.addEventListener('click', sendBroadcast);
    }

    // --- Initialization ---
    fetchData(); 
    setInterval(fetchData, 5000); 
});

</file_content>

Now that you have the latest state of the file, try the operation again with fewer/more precise SEARCH blocks.
(If you run into this error 3 times in a row, you may use the write_to_file tool as a fallback. Keep in mind, the write_to_file fallback is far from ideal, as this means you'll be re-writing the entire contents of the file just to make a few edits, which takes time and money. So let's bias towards using replace_in_file as effectively as possible)
</error><environment_details>
# VSCode Visible Files
agent-dashboard-server/public/script.js

# VSCode Open Tabs
../../Documents/Cline/MCP/cline-mcp-client/src/api/providers/base-provider.ts
../../Documents/Cline/MCP/cline-mcp-client/src/api/providers/gemini.ts
../../Documents/Cline/MCP/cline-mcp-client/src/shared/api.ts
../../Documents/Cline/MCP/cline-mcp-client/src/core/prompts/system.ts
Documentation Plan for Large Scale Agent Development/progress_evaluation_report.md
../../Documents/Cline/MCP/cline-mcp-client/src/types/clone-deep.d.ts
../../Documents/Cline/MCP/cline-mcp-client/src/index.ts
../../Documents/Cline/MCP/cline-mcp-client/src/mcp/McpHub.ts
../../Documents/Cline/MCP/cline-mcp-client/src/core/task/index.ts
../../Documents/Cline/MCP/cline-mcp-client/package.json
agent-dashboard-server/public/dashboard.html
agent-dashboard-server/public/script.js

# Current Time
4/2/2025, 11:02:11 PM (America/Phoenix, UTC-7:00)

# Current Mode
ACT MODE
</environment_details>
