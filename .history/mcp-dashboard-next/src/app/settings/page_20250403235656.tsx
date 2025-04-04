"use client";

import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Save, RefreshCw, User, Server, Database, 
  Shield, Bell, Cpu, Globe, Key
} from "lucide-react";
import AppLayout from "@/components/AppLayout";

export default function SettingsPage() {
  // General settings
  const [appName, setAppName] = useState("MCP Agent Dashboard");
  const [darkMode, setDarkMode] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30);
  
  // API settings
  const [apiEndpoint, setApiEndpoint] = useState("https://api.example.com/mcp");
  const [apiKey, setApiKey] = useState("••••••••••••••••");
  const [apiTimeout, setApiTimeout] = useState(30);
  const [apiRetries, setApiRetries] = useState(3);
  
  // Database settings
  const [dbHost, setDbHost] = useState("localhost");
  const [dbPort, setDbPort] = useState(27017);
  const [dbName, setDbName] = useState("mcp_dashboard");
  const [dbUser, setDbUser] = useState("admin");
  const [dbPassword, setDbPassword] = useState("••••••••••••••••");
  
  // Redis settings
  const [redisHost, setRedisHost] = useState("localhost");
  const [redisPort, setRedisPort] = useState(6379);
  const [redisPassword, setRedisPassword] = useState("••••••••••••••••");
  
  // NATS settings
  const [natsUrl, setNatsUrl] = useState("nats://localhost:4222");
  const [natsCluster, setNatsCluster] = useState("mcp-cluster");
  const [natsToken, setNatsToken] = useState("••••••••••••••••");
  
  // WebSocket settings
  const [wsPort, setWsPort] = useState(8080);
  const [wsSecure, setWsSecure] = useState(false);
  const [wsHeartbeat, setWsHeartbeat] = useState(30);
  
  // Security settings
  const [authEnabled, setAuthEnabled] = useState(true);
  const [jwtSecret, setJwtSecret] = useState("••••••••••••••••");
  const [jwtExpiry, setJwtExpiry] = useState(24);
  const [corsOrigins, setCorsOrigins] = useState("*");
  
  // Handle save settings
  const handleSaveSettings = () => {
    // In a real application, this would save settings to the server
    console.log("Saving settings...");
    
    // Mock successful save
    setTimeout(() => {
      alert("Settings saved successfully!");
    }, 1000);
  };
  
  // Handle test connection
  const handleTestConnection = (type: string) => {
    // In a real application, this would test the connection to the specified service
    console.log(`Testing ${type} connection...`);
    
    // Mock successful connection
    setTimeout(() => {
      alert(`${type} connection successful!`);
    }, 1500);
  };
  
  return (
    <AppLayout>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-[#7ebab5]">Settings</h1>
        <div className="flex space-x-2">
          <Button variant="outline" className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10">
            <RefreshCw size={16} className="mr-1" />
            Reset
          </Button>
          <Button className="bg-[#7ebab5] hover:bg-[#7ebab5]/80 text-[#1f2022]" onClick={handleSaveSettings}>
            <Save size={16} className="mr-1" />
            Save Changes
          </Button>
        </div>
      </div>
      
      <Tabs defaultValue="general" className="mb-6">
        <TabsList className="bg-[#2d3748]/80 border-[#7ebab5]/20 w-full justify-start mb-6">
          <TabsTrigger 
            value="general" 
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <User size={16} className="mr-1" />
            General
          </TabsTrigger>
          <TabsTrigger 
            value="api" 
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <Globe size={16} className="mr-1" />
            API
          </TabsTrigger>
          <TabsTrigger 
            value="database" 
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <Database size={16} className="mr-1" />
            Database
          </TabsTrigger>
          <TabsTrigger 
            value="messaging" 
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <Server size={16} className="mr-1" />
            Messaging
          </TabsTrigger>
          <TabsTrigger 
            value="security" 
            className="text-[#f6f5f5] data-[state=active]:text-[#7ebab5] data-[state=active]:border-b-2 data-[state=active]:border-[#7ebab5]"
          >
            <Shield size={16} className="mr-1" />
            Security
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="general" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">General Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure general application settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="app-name" className="text-[#f6f5f5]">Application Name</Label>
                  <Input 
                    id="app-name" 
                    value={appName} 
                    onChange={(e) => setAppName(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="dark-mode" className="text-[#f6f5f5]">Dark Mode</Label>
                    <Switch 
                      id="dark-mode" 
                      checked={darkMode} 
                      onCheckedChange={setDarkMode}
                      className="data-[state=checked]:bg-[#7ebab5]"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label htmlFor="notifications" className="text-[#f6f5f5]">Enable Notifications</Label>
                    <Switch 
                      id="notifications" 
                      checked={notifications} 
                      onCheckedChange={setNotifications}
                      className="data-[state=checked]:bg-[#7ebab5]"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label htmlFor="auto-refresh" className="text-[#f6f5f5]">Auto Refresh</Label>
                    <Switch 
                      id="auto-refresh" 
                      checked={autoRefresh} 
                      onCheckedChange={setAutoRefresh}
                      className="data-[state=checked]:bg-[#7ebab5]"
                    />
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="refresh-interval" className="text-[#f6f5f5]">Refresh Interval (seconds)</Label>
                <Input 
                  id="refresh-interval" 
                  type="number" 
                  value={refreshInterval} 
                  onChange={(e) => setRefreshInterval(parseInt(e.target.value))} 
                  className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5] w-full md:w-1/4"
                  disabled={!autoRefresh}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="api" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">API Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure API connection settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="api-endpoint" className="text-[#f6f5f5]">API Endpoint</Label>
                  <Input 
                    id="api-endpoint" 
                    value={apiEndpoint} 
                    onChange={(e) => setApiEndpoint(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="api-key" className="text-[#f6f5f5]">API Key</Label>
                  <Input 
                    id="api-key" 
                    type="password" 
                    value={apiKey} 
                    onChange={(e) => setApiKey(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="api-timeout" className="text-[#f6f5f5]">Timeout (seconds)</Label>
                  <Input 
                    id="api-timeout" 
                    type="number" 
                    value={apiTimeout} 
                    onChange={(e) => setApiTimeout(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="api-retries" className="text-[#f6f5f5]">Max Retries</Label>
                  <Input 
                    id="api-retries" 
                    type="number" 
                    value={apiRetries} 
                    onChange={(e) => setApiRetries(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </div>
              
              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleTestConnection("API")}
                >
                  Test Connection
                </Button>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 mt-6">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">WebSocket Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure WebSocket connection settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="ws-port" className="text-[#f6f5f5]">WebSocket Port</Label>
                  <Input 
                    id="ws-port" 
                    type="number" 
                    value={wsPort} 
                    onChange={(e) => setWsPort(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="ws-heartbeat" className="text-[#f6f5f5]">Heartbeat Interval (seconds)</Label>
                  <Input 
                    id="ws-heartbeat" 
                    type="number" 
                    value={wsHeartbeat} 
                    onChange={(e) => setWsHeartbeat(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-4 flex items-end">
                  <div className="flex items-center justify-between w-full">
                    <Label htmlFor="ws-secure" className="text-[#f6f5f5]">Secure WebSocket (WSS)</Label>
                    <Switch 
                      id="ws-secure" 
                      checked={wsSecure} 
                      onCheckedChange={setWsSecure}
                      className="data-[state=checked]:bg-[#7ebab5]"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleTestConnection("WebSocket")}
                >
                  Test Connection
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="database" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">MongoDB Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure MongoDB connection settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="db-host" className="text-[#f6f5f5]">Host</Label>
                  <Input 
                    id="db-host" 
                    value={dbHost} 
                    onChange={(e) => setDbHost(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="db-port" className="text-[#f6f5f5]">Port</Label>
                  <Input 
                    id="db-port" 
                    type="number" 
                    value={dbPort} 
                    onChange={(e) => setDbPort(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="db-name" className="text-[#f6f5f5]">Database Name</Label>
                <Input 
                  id="db-name" 
                  value={dbName} 
                  onChange={(e) => setDbName(e.target.value)} 
                  className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="db-user" className="text-[#f6f5f5]">Username</Label>
                  <Input 
                    id="db-user" 
                    value={dbUser} 
                    onChange={(e) => setDbUser(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="db-password" className="text-[#f6f5f5]">Password</Label>
                  <Input 
                    id="db-password" 
                    type="password" 
                    value={dbPassword} 
                    onChange={(e) => setDbPassword(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </div>
              
              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleTestConnection("MongoDB")}
                >
                  Test Connection
                </Button>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20 mt-6">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">Redis Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure Redis connection settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="redis-host" className="text-[#f6f5f5]">Host</Label>
                  <Input 
                    id="redis-host" 
                    value={redisHost} 
                    onChange={(e) => setRedisHost(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="redis-port" className="text-[#f6f5f5]">Port</Label>
                  <Input 
                    id="redis-port" 
                    type="number" 
                    value={redisPort} 
                    onChange={(e) => setRedisPort(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="redis-password" className="text-[#f6f5f5]">Password</Label>
                <Input 
                  id="redis-password" 
                  type="password" 
                  value={redisPassword} 
                  onChange={(e) => setRedisPassword(e.target.value)} 
                  className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                />
              </div>
              
              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleTestConnection("Redis")}
                >
                  Test Connection
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="messaging" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">NATS Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure NATS messaging system settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="nats-url" className="text-[#f6f5f5]">NATS URL</Label>
                <Input 
                  id="nats-url" 
                  value={natsUrl} 
                  onChange={(e) => setNatsUrl(e.target.value)} 
                  className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="nats-cluster" className="text-[#f6f5f5]">Cluster Name</Label>
                  <Input 
                    id="nats-cluster" 
                    value={natsCluster} 
                    onChange={(e) => setNatsCluster(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="nats-token" className="text-[#f6f5f5]">Authentication Token</Label>
                  <Input 
                    id="nats-token" 
                    type="password" 
                    value={natsToken} 
                    onChange={(e) => setNatsToken(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                  />
                </div>
              </div>
              
              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  className="border-[#7ebab5]/20 text-[#7ebab5] hover:bg-[#7ebab5]/10"
                  onClick={() => handleTestConnection("NATS")}
                >
                  Test Connection
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="security" className="mt-0">
          <Card className="bg-[#2d3748]/80 backdrop-blur-md border-[#7ebab5]/20">
            <CardHeader>
              <CardTitle className="text-[#7ebab5]">Authentication Settings</CardTitle>
              <CardDescription className="text-[#f6f5f5]/70">
                Configure authentication and security settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <Label htmlFor="auth-enabled" className="text-[#f6f5f5]">Enable Authentication</Label>
                <Switch 
                  id="auth-enabled" 
                  checked={authEnabled} 
                  onCheckedChange={setAuthEnabled}
                  className="data-[state=checked]:bg-[#7ebab5]"
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="jwt-secret" className="text-[#f6f5f5]">JWT Secret Key</Label>
                  <Input 
                    id="jwt-secret" 
                    type="password" 
                    value={jwtSecret} 
                    onChange={(e) => setJwtSecret(e.target.value)} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                    disabled={!authEnabled}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="jwt-expiry" className="text-[#f6f5f5]">JWT Expiry (hours)</Label>
                  <Input 
                    id="jwt-expiry" 
                    type="number" 
                    value={jwtExpiry} 
                    onChange={(e) => setJwtExpiry(parseInt(e.target.value))} 
                    className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5]"
                    disabled={!authEnabled}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="cors-origins" className="text-[#f6f5f5]">CORS Allowed Origins</Label>
                <Textarea 
                  id="cors-origins" 
                  value={corsOrigins} 
                  onChange={(e) => setCorsOrigins(e.target.value)} 
                  className="bg-[#1f2022] border-[#7ebab5]/20 text-[#f6f5f5] min-h-[100px]"
                  placeholder="Enter allowed origins, one per line or comma-separated"
                />
                <p className="text-xs text-[#f6f5f5]/70">
                  Use * to allow all origins, or specify domains like https://example.com
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
