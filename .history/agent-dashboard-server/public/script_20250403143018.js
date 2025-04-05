document.addEventListener('DOMContentLoaded', () => {
    const agentList = document.getElementById('agent-list');
    const threadList = document.getElementById('thread-list');
    const workflowList = document.getElementById('workflow-list');
    const projectList = document.getElementById('project-list');
    const goalList = document.getElementById('goal-list');
    const messageView = document.getElementById('message-view');
    const messagesTitle = document.getElementById('messages-title');
    const broadcastContent = document.getElementById('broadcast-content');
    const broadcastUrgent = document.getElementById('broadcast-urgent'); // Get checkbox
    const sendBroadcastBtn = document.getElementById('send-broadcast-btn');
    const broadcastStatus = document.getElementById('broadcast-status');
    const cyContainer = document.getElementById('cy-agent-graph'); // Original agent graph
    const cyWorkflowContainer = document.getElementById('cy-workflow-graph');
    const workflowStepDetailsContainer = document.getElementById('workflow-step-details');
    const cyInteractionContainer = document.getElementById('cy-interaction-graph'); // Interaction graph container

    // Start Project Panel Elements
    const startProjectNameInput = document.getElementById('setup-project-name');
    const startProjectDescInput = document.getElementById('setup-project-desc');
    const startMethodologyInput = document.getElementById('setup-methodology');
    const startTeamStructureInput = document.getElementById('setup-team-structure');
    const startProjectBtn = document.getElementById('start-project-btn');
    const startProjectStatusDiv = document.getElementById('start-project-status');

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
            // ... (add similar error handling for other lists) ...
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
        renderInteractionGraph(currentData.agents || [], currentData.interactions || []); // Call interaction graph render
    }

    // Placeholder for missing function
    function renderWorkflowList() {
        const workflowList = document.getElementById('workflow-list');
        if (!workflowList) return;
        workflowList.innerHTML = '<li>Workflow rendering not implemented yet.</li>';
        // TODO: Implement actual workflow list rendering based on currentData.workflows
         console.log("Rendering workflow list placeholder...");
         // Example structure if workflows is an object:
         const workflows = currentData.workflows ? Object.values(currentData.workflows) : [];
         if (workflows.length === 0) {
            workflowList.innerHTML = "<li>No workflows defined yet.</li>";
            return;
         }
         workflows.forEach(workflow => {
             const li = document.createElement('li');
             // Basic display - enhance later
             li.textContent = `Workflow: ${workflow.name || workflow.id} (${workflow.status || 'N/A'})`;
             workflowList.appendChild(li);
         });
    }

    // --- Rendering Functions (Keep existing ones like renderAgentList, renderProjectList, etc.) ---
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
			const statusClass = `status-${goal.status || "pending"}`;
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
				"<p>Select a workflow to view details.</p>";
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
							"text-max-width": "70px",
							width: "80px", // Make nodes wider for better text fit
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
				tooltip.style.pointerEvents = "none"; // Important!
				document.body.appendChild(tooltip);
			}

			// Add tooltip event listeners specifically for cyWorkflow
			cyWorkflow.on("mouseover", "node", function (event) {
				if (!tooltip) return;
				const node = event.target;
				const step = node.data("details"); // Assuming step data is stored
				const pos = event.renderedPosition; // Use event position for initial placement
				if (!step) return;

				tooltip.innerHTML = `
                    <strong>Step: ${step.step_id || "N/A"}</strong><br>
                    Status: ${step.status || "pending"}<br>
                    Desc: ${step.description?.substring(0, 50) || "N/A"}...<br>
                    ${
											step.assigned_agent_id
												? `Agent: ${step.assigned_agent_id}<br>`
												: ""
										}
                    ${
											step.assigned_role
												? `Role: ${step.assigned_role}<br>`
												: ""
										}
                    ${
											step.error
												? `<span style="color:red;">Error: ${step.error}</span>`
												: ""
										}
                `;
				tooltip.style.left = pos.x + 10 + "px"; // Offset slightly from cursor
				tooltip.style.top = pos.y + 10 + "px";
				tooltip.style.display = "block";
			});

			cyWorkflow.on("mouseout", "node", function (event) {
				if (tooltip) tooltip.style.display = "none";
			});

			// Update tooltip position if the node position changes
			cyWorkflow.on("position", "node", function(event) {
                 if (tooltip && tooltip.style.display === 'block') {
                     const node = event.target;
                     const pos = node.renderedPosition();
                     tooltip.style.left = pos.x + 10 + 'px';
                     tooltip.style.top = pos.y + 10 + 'px';
                 }
             });

		} else {
			// Update existing workflow graph
			cyWorkflow.elements().remove();
			cyWorkflow.add(elements);
			cyWorkflow
				.layout({ name: "dagre", rankDir: "LR", spacingFactor: 1.2 })
				.run();
		}
	}

	function renderAgentGraph() {
		// Check if Cytoscape is loaded
		if (typeof cytoscape === "undefined") {
			console.error(
				"Cytoscape library not loaded yet. Skipping graph rendering."
			);
			if (cyContainer)
				cyContainer.innerHTML =
					'<p style="color: red;">Error: Graph library (Cytoscape) not loaded.</p>';
			return;
		}

		if (!cyContainer) return; // Check if the container exists

		const agents = currentData.agents || [];
        // Removed interactions logic for the original graph

		const elements = [];
        // Nodes (Agents) - Keep this part
		agents.forEach((agent) => {
			elements.push({
				data: {
					id: agent.id,
					label: agent.name || agent.id,
					status: agent.status || "offline",
					details: agent, // Store full agent data for tooltip
				},
			});
		});

        // Edges (based on shared threads) - Keep this part
		const edges = new Set(); // Use a Set to avoid duplicate edges
		Object.values(currentData.threads || {}).forEach((thread) => {
			const participants = thread.participants || [];
			for (let i = 0; i < participants.length; i++) {
				for (let j = i + 1; j < participants.length; j++) {
					const source = participants[i];
					const target = participants[j];
					const edgeId = [source, target].sort().join("-");
					if (!edges.has(edgeId)) {
						elements.push({
							data: { id: edgeId, source: source, target: target },
						});
						edges.add(edgeId);
					}
				}
			}
		});

		// Initialize or update Cytoscape
		if (!cy) { // If graph hasn't been initialized
			cy = cytoscape({
				container: cyContainer,
				elements: elements,
				style: [
					{
						selector: "node",
						style: {
							"background-color": (ele) => {
								switch (ele.data("status")) {
									case "online": return "#90ee90"; // LightGreen
                                    case "available": return "#90ee90"; // Treat available same as online
                                    case "idle": return "#add8e6"; // LightBlue
                                    case "busy": return "#ffa500"; // Orange
                                    case "offline": return "#d3d3d3"; // LightGray
                                    case "error": return "#ff7f7f"; // Light Red
									default: return "#808080"; // Gray
								}
							},
							"label": "data(label)",
							"font-size": "10px", // Adjusted font size
							"text-valign": "bottom",
							"text-margin-y": "2px", // Adjusted margin
                            'width': '30px',
							'height': '30px'
						}
					},
					{
						selector: "edge",
						style: {
							'width': 1,
							'line-color': '#ccc',
							'curve-style': 'bezier'
						}
					}
				],
				layout: {
					name: "cose", // Force-directed layout
					animate: false,
					padding: 30,
                    idealEdgeLength: 100,
                    nodeOverlap: 4,
                    nestingFactor: 1.2,
                    gravity: 1,
                    numIter: 1000,
                    initialTemp: 400,
                    coolingFactor: 0.99,
                    minTemp: 1.0
				}
			});
            
            // Add tooltip div if it doesn't exist (shared)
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
                tooltip.style.pointerEvents = 'none';
                document.body.appendChild(tooltip);
            }

			// Hover events for tooltip
			cy.on('mouseover', 'node', (event) => {
                const node = event.target;
                const agent = node.data('details');
                const pos = event.renderedPosition; // Use renderedPosition for positioning
                
                if (!agent) return;

				tooltip.innerHTML = `
                    <strong>${agent.name || agent.id}</strong><br>
                    Status: ${agent.status || 'offline'}<br>
                     Role: ${agent.role || 'N/A'}<br> 
                    Task: ${agent.current_task || 'Idle'} ${
					agent.status === "busy" &&
					agent.progress_metric !== undefined &&
					agent.progress_metric !== null
						? `(${agent.progress_metric * 100}%)`
						: ""
				}<br>
                    Last Seen: ${agent.last_heartbeat ? new Date(agent.last_heartbeat).toLocaleString() : 'Never'}
                     ${agent.error_info ? `<br><span style="color:red;">Error: ${agent.error_info}</span>` : ''}
                `;
				tooltip.style.left = pos.x + 10 + 'px';
				tooltip.style.top = pos.y + 10 + 'px';
				tooltip.style.display = 'block';
			});

			cy.on('mouseout', 'node', (event) => {
				if (tooltip) tooltip.style.display = 'none';
			});

             // Update tooltip position on node move
            cy.on('position', 'node', function(event) {
                if (tooltip && tooltip.style.display === 'block') {
                     const node = event.target;
                     const pos = node.renderedPosition();
                     tooltip.style.left = pos.x + 10 + 'px';
                     tooltip.style.top = pos.y + 10 + 'px';
                 }
             });

		} else {
            // Update existing graph
             const agentIdsInData = agents.map(a => a.id);
             // Remove nodes not present in new data
             cy.nodes().forEach(node => {
                if (!agentIdsInData.includes(node.id())) {
                    cy.remove(node);
                }
             });
             // Add/Update nodes
             agents.forEach(agent => {
                let existingNode = cy.getElementById(agent.id);
                if (existingNode.length > 0) {
                    existingNode.data('details', agent);
                    existingNode.data('status', agent.status || 'offline');
                } else {
                    cy.add({ data: { id: agent.id, label: agent.name || agent.id, status: agent.status || 'offline', details: agent } });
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
                         if (!edges.has(edgeId) && cy.getElementById(source).length > 0 && cy.getElementById(target).length > 0) {
                             cy.add({ data: { id: edgeId, source: source, target: target } });
                             edges.add(edgeId);
                         }
                     }
                }
            });

            // Re-run layout
			cy.layout({ name: 'cose', animate: true, padding: 30 }).run();
		}
	}


	// --- NEW: Interaction Graph Rendering ---
	// Function to render the agent interaction graph
	const renderInteractionGraph = (agents = [], interactions = []) => { // Removed type annotations
		const container = document.getElementById('cy-interaction-graph'); // Use the new ID from HTML update
		if (!container) {
			// console.error('Container #cy-interaction-graph not found.'); // Don't log error if element just missing
			return; // Exit if container doesn't exist
		}
		if (typeof cytoscape === 'undefined') {
			console.error('Cytoscape library not loaded yet.');
			container.innerHTML = '<p style="color: red;">Error: Graph library not loaded.</p>';
			return;
		}

		// Ensure data are arrays (redundant checks, but safe)
		agents = Array.isArray(agents) ? agents : [];
		interactions = Array.isArray(interactions) ? interactions : [];

		const elements = [];

		// Nodes (Agents)
		agents.forEach(agent => {
			if (!agent || !agent.id) return; // Skip invalid agent data
			elements.push({
				group: 'nodes',
				data: {
					id: agent.id,
					label: `${agent.name || agent.id} (${agent.role || 'N/A'})`, // Use Role in label
					group: agent.group || 'default',
					status: agent.status || 'offline' // Store status for styling
				},
				// Add classes based on status for styling via stylesheet
                classes: `status-${agent.status || 'offline'}`
			});
		});

		// Edges (Interactions)
		interactions.forEach((interaction, index) => {
			const sourceId = interaction.source;
			const targetId = interaction.target;
			// Ensure both source and target agents exist in the current agent list
			const sourceExists = agents.some(a => a.id === sourceId);
			const targetExists = agents.some(a => a.id === targetId);

			if (sourceExists && targetExists) {
				elements.push({
					group: 'edges',
					data: {
						id: `interaction_${index}`, // Use index for unique ID
						source: sourceId,
						target: targetId,
						label: interaction.count, // Display interaction count
						// Potentially add interaction type or timestamp if needed for styling/tooltip
						type: interaction.type, // Store type
						timestamp: interaction.timestamp // Store timestamp
					}
				});
			} else {
				console.warn(`Skipping interaction edge: Node not found for ${sourceId} or ${targetId}`);
			}
		});


		// Initialize or update Cytoscape for the interaction graph
		if (!cyInteraction) { // Initialize
			cyInteraction = cytoscape({
				container: container,
				elements: elements,
				style: [ // Define styles for the interaction graph
					{
						selector: 'node',
						style: {
							'background-color': (ele) => { // Consistent status colors
								switch (ele.data('status')) {
									case 'online': return '#90ee90'; // LightGreen
									case 'available': return '#90ee90';
									case 'idle': return '#add8e6'; // LightBlue
									case 'busy': return '#ffa500'; // Orange
									case 'offline': return '#d3d3d3'; // LightGray
                                    case 'error': return '#ff7f7f'; // Light Red
									default: return '#808080'; // Gray
								}
							},
							'label': 'data(label)',
							'font-size': '10px',
							'text-valign': 'bottom',
                            'text-halign': 'center',
							'text-margin-y': '2px',
							'width': '35px', // Slightly larger nodes maybe
							'height': '35px'
						}
					},
					{
						selector: 'edge',
						style: {
							'width': 2, // Thicker edges for interactions
							'line-color': '#aab', // Different edge color
							'target-arrow-shape': 'triangle',
							'target-arrow-color': '#aab',
							'curve-style': 'bezier',
							'label': 'data(label)', // Show count on edge
							'font-size': '9px',
							'color': '#333',
                            'text-rotation': 'autorotate',
                            'text-background-opacity': 0.7,
                            'text-background-color': 'white',
                            'text-background-padding': '1px'
						}
					}
				],
				layout: {
					name: 'cose', // Use cose layout again, or try another one like 'circle' or 'grid'
					animate: false,
					padding: 40,
                    idealEdgeLength: 120, // Adjust spacing
                    nodeOverlap: 10,
                    // Add more layout options if needed
				}
			});

            // Tooltip logic for interaction graph nodes (can reuse the shared tooltip element)
            if (!tooltip) { // Create tooltip if it wasn't created by the other graph
                 tooltip = document.createElement('div');
                 tooltip.id = 'cy-tooltip';
                 // ... (set tooltip styles as before) ...
                 tooltip.style.position = 'absolute';
                 tooltip.style.display = 'none';
                 tooltip.style.padding = '10px';
                 tooltip.style.background = 'rgba(0, 0, 0, 0.7)';
                 tooltip.style.color = 'white';
                 tooltip.style.border = '1px solid #ccc';
                 tooltip.style.borderRadius = '4px';
                 tooltip.style.fontSize = '12px';
                 tooltip.style.pointerEvents = 'none';
                 document.body.appendChild(tooltip);
            }

            cyInteraction.on('mouseover', 'node', (event) => {
                 const node = event.target;
                 const agent = agents.find(a => a.id === node.id()); // Find agent data
                 const pos = event.renderedPosition;
                 if (!agent || !tooltip) return;

                 tooltip.innerHTML = `
                     <strong>${agent.name || agent.id}</strong><br>
                     Status: ${agent.status || 'offline'}<br>
                     Role: ${agent.role || 'N/A'}<br>
                     Task: ${agent.current_task || 'Idle'}<br>
                     Last Seen: ${agent.last_heartbeat ? new Date(agent.last_heartbeat).toLocaleString() : 'Never'}
                 `;
                 tooltip.style.left = pos.x + 15 + 'px';
                 tooltip.style.top = pos.y + 15 + 'px';
                 tooltip.style.display = 'block';
             });

            cyInteraction.on('mouseout', 'node', (event) => {
                 if (tooltip) tooltip.style.display = 'none';
             });

            cyInteraction.on('position', 'node', function(event) {
                 if (tooltip && tooltip.style.display === 'block') {
                     const node = event.target;
                     const pos = node.renderedPosition();
                     tooltip.style.left = pos.x + 10 + 'px';
                     tooltip.style.top = pos.y + 10 + 'px';
                 }
            });


		} else { // Update existing graph
			cyInteraction.elements().remove(); // Clear old elements
			cyInteraction.add(elements); // Add new elements
			// Re-run layout, maybe use a different one?
			cyInteraction.layout({ name: 'cose', animate: true, padding: 40 }).run();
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
			
			const threadInfo = document.createElement('div');
			threadInfo.style.display = 'flex';
			threadInfo.style.justifyContent = 'space-between';
			threadInfo.style.alignItems = 'center';

			const titleSpan = document.createElement('span');
			titleSpan.textContent = thread.title || `Thread ${thread.id}`;
			titleSpan.style.fontWeight = 'bold';

			const participantSpan = document.createElement('span');
			participantSpan.textContent = ` (${thread.participants?.length || 0} participants)`;
			participantSpan.style.fontSize = '0.8em';
			participantSpan.style.color = '#666';

			titleSpan.appendChild(participantSpan);
			threadInfo.appendChild(titleSpan);

			const buttonContainer = document.createElement('span');
			buttonContainer.style.marginLeft = '10px';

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
				li.style.backgroundColor = '#e9ecef';
			}

			// Add click listener to the list item itself to show messages
			li.addEventListener('click', () => {
				selectedThreadId = thread.id;
				renderMessageView(); // Update message view
                // Update styles for all items to remove selection highlight
                 document.querySelectorAll('#thread-list li').forEach(item => {
                     item.style.backgroundColor = '';
                 });
                 // Highlight the clicked item
                 li.style.backgroundColor = '#e9ecef';
			});
			
			threadList.appendChild(li);
		});
	}

	function renderMessageView() {
		if (!messageView || !messagesTitle) return;

		const thread = selectedThreadId ? (currentData.threads || []).find(t => t.id === selectedThreadId) : null;

		if (thread) { // Check if thread was found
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
			// Clear only if it hasn't been replaced by another message/command
            if (broadcastStatus.innerHTML.includes('Prepared MCP Command')) {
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
        startProjectStatusDiv.textContent = 'Preparing project command...'; // Updated message
        startProjectStatusDiv.style.color = 'orange';

        try {
             // Prepare the command structure
            const commandData = {
                server_name: "team-communications", // Target server
                tool_name: "create_project",     // Target tool
                arguments: {                       // Arguments for the tool
                     name: projectName,
                     description: projectDesc,
                     ...(methodology && { methodology: methodology }), // Conditionally add methodology
                     ...(team_structure && { team_structure: team_structure }) // Conditionally add team structure
                }
            };

            // Display prepared command instead of making the request directly
            startProjectStatusDiv.innerHTML = `<h4>Project Creation Command Prepared:</h4><pre>${JSON.stringify(commandData, null, 2)}</pre><button class="copy-btn">Copy Command</button>`;
            startProjectStatusDiv.style.color = 'blue'; // Indicate ready to copy

            const copyBtn = startProjectStatusDiv.querySelector('.copy-btn');
            if (copyBtn) {
                copyBtn.onclick = () => {
                    navigator.clipboard.writeText(JSON.stringify(commandData, null, 2))
                        .then(() => {
                            copyBtn.textContent = 'Copied!';
                            // Optionally clear after a delay
                            setTimeout(() => {
                                if (startProjectStatusDiv.textContent?.startsWith('Project Creation Command Prepared')) {
                                     startProjectStatusDiv.textContent = '';
                                }
                            }, 5000); 
                        })
                        .catch(err => {
                             console.error('Failed to copy command:', err);
                             startProjectStatusDiv.textContent = 'Error copying command!';
                             startProjectStatusDiv.style.color = 'red';
                        });
                };
            }

            // Clear input fields after preparing command
            startProjectNameInput.value = '';
            startProjectDescInput.value = '';
            startMethodologyInput.value = '';
            startTeamStructureInput.value = '';

        } catch (error) { // Use general error type
            console.error('Error preparing project command:', error);
            startProjectStatusDiv.textContent = `Error: ${error.message}`;
            startProjectStatusDiv.style.color = 'red';
        } finally {
            startProjectBtn.disabled = false;
             // Auto-clear status after a delay
             setTimeout(() => {
                if (startProjectStatusDiv && (startProjectStatusDiv.textContent?.startsWith('Project') || startProjectStatusDiv.textContent?.startsWith('Error:'))) {
                     startProjectStatusDiv.textContent = '';
                 }
            }, 15000); // Increased timeout for user to copy
        }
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
        broadcastStatus.textContent = 'Preparing broadcast command...';
        broadcastStatus.style.color = 'orange';

        try {
            const response = await fetch(API_ENDPOINT); // Fetch current agent data first
            if (!response.ok) throw new Error('Could not fetch agent list for broadcast.');
            const data = await response.json();
            const recipientIds = (data.agents || []).map((a) => a.id); // Make sure to map agent IDs

            if (recipientIds.length === 0) {
                throw new Error("No active agents found to broadcast to.");
            }
            
            const mcpCommand = {
                server_name: "team-communications", // Target server
                tool_name: "broadcast_message",     // Target tool
                arguments: {                       // Arguments for the tool
                    sender_id: 'dashboard-broadcaster', // Hardcoded sender for now
                    recipient_ids: recipientIds,
                    content: content,
                    urgent: isUrgent,
                },
            };

            broadcastStatus.innerHTML = `<h4>Broadcast prepared (copy command below):</h4><pre>${JSON.stringify(mcpCommand, null, 2)}</pre><button class="copy-btn">Copy Command</button>`;
            broadcastStatus.style.color = 'green'; 

            const copyBtn = broadcastStatus.querySelector('.copy-btn');
            if (copyBtn) {
                copyBtn.onclick = () => {
                    navigator.clipboard.writeText(JSON.stringify(mcpCommand, null, 2))
                        .then(() => {
                            copyBtn.textContent = 'Copied!';
                            setTimeout(() => { 
                                 if (copyBtn.textContent === 'Copied!') copyBtn.textContent = 'Copy Command'; 
                            }, 2000);
                        })
                        .catch(err => console.error('Failed to copy command:', err));
                };
            }
            
            broadcastContent.value = ''; 
            broadcastUrgent.checked = false; // Reset checkbox

        } catch (error) { // Use general error type
            console.error('Error preparing broadcast:', error);
            broadcastStatus.textContent = `Error: ${error.message}`;
            broadcastStatus.style.color = 'red';
        } finally {
            sendBroadcastBtn.disabled = false;
             // Auto-clear status after a delay
             setTimeout(() => {
                 if (broadcastStatus && (broadcastStatus.textContent?.startsWith('Broadcast prepared') || broadcastStatus.textContent?.startsWith('Error:'))) {
                     broadcastStatus.textContent = '';
                 }
            }, 15000); // Clear after 15 seconds
        }
    }

     if (startProjectBtn) {
        startProjectBtn.addEventListener('click', startProject);
    }
    if (sendBroadcastBtn) {
        sendBroadcastBtn.addEventListener('click', sendBroadcast);
    }

    // --- Initialization ---
    fetchData(); 
    setInterval(fetchData, 5000); // Refresh every 5 seconds
});
