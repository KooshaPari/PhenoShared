"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutGrid, 
  Network, 
  Users, 
  Workflow, 
  MessageSquare, 
  Settings, 
  Menu, 
  X,
  LogOut
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { 
  Sheet, 
  SheetContent, 
  SheetTrigger 
} from "@/components/ui/sheet";

interface MainLayoutProps {
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutGrid },
    { name: "Agents", href: "/agents", icon: Users },
    { name: "Network", href: "/network", icon: Network },
    { name: "Workflows", href: "/workflows", icon: Workflow },
    { name: "Communications", href: "/communications", icon: MessageSquare },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  const NavLink = ({ 
    href, 
    icon: Icon, 
    name, 
    onClick 
  }: { 
    href: string; 
    icon: React.ElementType; 
    name: string;
    onClick?: () => void;
  }) => {
    const isActive = pathname === href;
    
    return (
      <Link 
        href={href} 
        onClick={onClick}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 transition-all",
          isActive 
            ? "bg-[#7ebab5]/10 text-[#7ebab5]" 
            : "text-[#f6f5f5]/70 hover:bg-[#7ebab5]/5 hover:text-[#7ebab5]"
        )}
      >
        <Icon className="h-5 w-5" />
        <span>{name}</span>
        {isActive && (
          <div className="ml-auto h-1.5 w-1.5 rounded-full bg-[#7ebab5]" />
        )}
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#1f2022] text-[#f6f5f5]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r border-[#7ebab5]/10 bg-[#1f2022]">
        <div className="flex h-14 items-center border-b border-[#7ebab5]/10 px-4">
          <h1 className="text-xl font-bold text-[#7ebab5]">MCP Dashboard</h1>
        </div>
        <nav className="flex-1 overflow-auto p-4 space-y-2">
          {navigation.map((item) => (
            <NavLink 
              key={item.name} 
              href={item.href} 
              icon={item.icon} 
              name={item.name} 
            />
          ))}
        </nav>
        <div className="border-t border-[#7ebab5]/10 p-4">
          <Button 
            variant="outline" 
            className="w-full justify-start text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/5"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Mobile Menu */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-[#1f2022] border-r border-[#7ebab5]/10">
          <div className="flex h-14 items-center border-b border-[#7ebab5]/10 px-4">
            <h1 className="text-xl font-bold text-[#7ebab5]">MCP Dashboard</h1>
          </div>
          <nav className="flex-1 overflow-auto p-4 space-y-2">
            {navigation.map((item) => (
              <NavLink 
                key={item.name} 
                href={item.href} 
                icon={item.icon} 
                name={item.name} 
                onClick={() => setIsMobileMenuOpen(false)}
              />
            ))}
          </nav>
          <div className="border-t border-[#7ebab5]/10 p-4">
            <Button 
              variant="outline" 
              className="w-full justify-start text-[#f6f5f5]/70 hover:text-[#7ebab5] hover:bg-[#7ebab5]/5"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex h-14 items-center border-b border-[#7ebab5]/10 bg-[#1f2022] px-4 md:hidden">
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="mr-2">
              <Menu className="h-5 w-5 text-[#7ebab5]" />
              <span className="sr-only">Toggle menu</span>
            </Button>
          </SheetTrigger>
          <h1 className="text-lg font-bold text-[#7ebab5]">MCP Dashboard</h1>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
