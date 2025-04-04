"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, Users, FolderKanban, GitBranch, 
  BarChart2, Settings, Menu, X, ChevronRight
} from "lucide-react";
import { Button } from "./ui/button";

interface AppLayoutProps {
  children: React.ReactNode;
}

const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  const navItems = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "Agents", href: "/agents", icon: Users },
    { name: "Projects", href: "/projects", icon: FolderKanban },
    { name: "Workflows", href: "/workflows", icon: GitBranch },
    { name: "Analytics", href: "/analytics", icon: BarChart2 },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1f2022] to-[#2d3748]">
      {/* Mobile sidebar toggle */}
      <div className="lg:hidden fixed top-4 left-4 z-50">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 text-[#7ebab5]"
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </Button>
      </div>

      {/* Sidebar */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 transform transition-transform duration-300 ease-in-out lg:translate-x-0 bg-[#2d3748]/80 backdrop-blur-md border-r border-[#7ebab5]/20",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-[#7ebab5]/20">
            <h1 className="text-2xl font-bold text-[#7ebab5]">MCP</h1>
            <p className="text-[#f6f5f5]/70 text-sm">Agent Orchestration</p>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center px-4 py-3 rounded-md group transition-all",
                    isActive
                      ? "bg-[#7ebab5]/10 text-[#7ebab5]"
                      : "text-[#f6f5f5] hover:bg-[#1f2022]/40 hover:text-[#7ebab5]"
                  )}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon
                    size={20}
                    className={cn(
                      "mr-3",
                      isActive ? "text-[#7ebab5]" : "text-[#f6f5f5]/70 group-hover:text-[#7ebab5]"
                    )}
                  />
                  {item.name}
                  {isActive && (
                    <ChevronRight
                      size={16}
                      className="ml-auto text-[#7ebab5]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* User info */}
          <div className="p-4 border-t border-[#7ebab5]/20">
            <div className="flex items-center">
              <div className="w-8 h-8 rounded-full bg-[#7ebab5] flex items-center justify-center text-[#1f2022] font-bold">
                A
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-[#f6f5f5]">Admin</p>
                <p className="text-xs text-[#f6f5f5]/70">admin@example.com</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div
        className={cn(
          "transition-all duration-300 ease-in-out",
          "lg:ml-64 min-h-screen"
        )}
      >
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
};

export default AppLayout;
