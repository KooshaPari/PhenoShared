"use client"

import { CardContent } from "@/components/ui/card"

import { CardDescription } from "@/components/ui/card"

import { CardTitle } from "@/components/ui/card"

import { CardHeader } from "@/components/ui/card"

import { Card } from "@/components/ui/card"

import { useEffect, useRef } from "react"
import * as d3 from "d3"

interface AgentHierarchyProps {
  data: any[]
}

export function AgentHierarchy({ data }: AgentHierarchyProps) {
  const svgRef = useRef(null)

  useEffect(() => {
    if (!data || data.length === 0) return

    const svg = d3.select(svgRef.current)
    const width = 600
    const height = 400

    // Create a hierarchical structure
    const stratify = d3
      .stratify()
      .id((d: any) => d.name)
      .parentId((d: any) => d.parentAgent)
    const root = stratify(data)

    // Define the tree layout
    const treeLayout = d3.tree().size([width, height - 50])

    // Create the tree
    treeLayout(root)

    // Create links
    const links = svg
      .selectAll(".link")
      .data(root.links())
      .join("path")
      .attr("class", "link")
      .attr("d", (d: any) => {
        return `
         M${d.source.x},${d.source.y}
         C${d.source.x},${(d.source.y + d.target.y) / 2}
          ${d.target.x},${(d.source.y + d.target.y) / 2}
          ${d.target.x},${d.target.y}
       `
      })

    // Create nodes
    const nodes = svg
      .selectAll(".node")
      .data(root.descendants())
      .join("g")
      .attr("class", "node")
      .attr("transform", (d: any) => `translate(${d.x},${d.y})`)

    nodes.append("circle").attr("r", 5).style("fill", "#69b3a2")

    nodes
      .append("text")
      .attr("dy", ".35em")
      .attr("x", (d: any) => (d.children ? -13 : 13))
      .style("text-anchor", (d: any) => (d.children ? "end" : "start"))
      .text((d: any) => d.data.name)

    // Styling
    svg.selectAll(".node text").attr("font-size", "12px")
    svg.selectAll(".link").attr("fill", "none").attr("stroke", "#ccc").attr("stroke-width", "2px")
  }, [data])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent Hierarchy</CardTitle>
        <CardDescription>Hierarchical view of agents</CardDescription>
      </CardHeader>
      <CardContent>
        <svg ref={svgRef} width={600} height={400} />
      </CardContent>
    </Card>
  )
}
