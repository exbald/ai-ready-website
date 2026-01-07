"use client";

import { useState } from "react";
import {
  FileText,
  Code,
  Download,
  Copy,
  Check,
  Lock,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

type FileType = "llms-txt" | "structured-data";

interface GeneratedFile {
  id: string;
  scanId: string;
  userId: string;
  fileType: string;
  content: string;
  createdAt: string;
}

interface FilePreviewProps {
  scanId: string;
  files: GeneratedFile[];
  userTier: "free" | "logged_in" | "paid";
}

export function FilePreview({ scanId, files, userTier }: FilePreviewProps) {
  const [loading, setLoading] = useState<FileType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedFiles, setGeneratedFiles] =
    useState<GeneratedFile[]>(files);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isPaidUser = userTier === "paid";

  const llmsTxtFile = generatedFiles.find((f) => f.fileType === "llms-txt");
  const structuredDataFile = generatedFiles.find(
    (f) => f.fileType === "structured-data"
  );

  const handleGenerate = async (fileType: FileType) => {
    setLoading(fileType);
    setError(null);

    try {
      const response = await fetch(`/api/scan/${scanId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileType }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || data.error || "Failed to generate file");
      }

      const data = await response.json();
      setGeneratedFiles((prev) => {
        // Replace if exists, otherwise add
        const existing = prev.findIndex((f) => f.fileType === fileType);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = data.file;
          return updated;
        }
        return [...prev, data.file];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(null);
    }
  };

  const handleCopy = async (content: string, fileId: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(fileId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Locked state for non-paid users
  if (!isPaidUser) {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-muted-foreground" />
            Downloadable Files
            <Badge variant="secondary" className="ml-2">
              Pro
            </Badge>
          </CardTitle>
          <CardDescription>
            Generate optimized files for AI crawlers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Lock className="h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="font-medium mb-2">Upgrade to Pro</h4>
            <p className="text-sm text-muted-foreground mb-4 max-w-sm">
              Generate ready-to-use llms.txt and Schema.org structured data
              files optimized for your website.
            </p>
            <Button asChild>
              <a href="/pricing">Upgrade Now</a>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          Downloadable Files
        </CardTitle>
        <CardDescription>
          Generate and download optimized files for your website
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="flex items-center gap-2 text-destructive mb-4 p-3 bg-destructive/10 rounded-lg">
            <AlertCircle className="h-4 w-4" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <Tabs defaultValue="llms-txt">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="llms-txt" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              llms.txt
            </TabsTrigger>
            <TabsTrigger
              value="structured-data"
              className="flex items-center gap-2"
            >
              <Code className="h-4 w-4" />
              Structured Data
            </TabsTrigger>
          </TabsList>

          {/* llms.txt Tab */}
          <TabsContent value="llms-txt" className="mt-4">
            {llmsTxtFile ? (
              <div className="space-y-4">
                <pre className="text-xs bg-muted p-4 rounded-lg overflow-x-auto max-h-80 overflow-y-auto">
                  {llmsTxtFile.content}
                </pre>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleCopy(llmsTxtFile.content, llmsTxtFile.id)
                    }
                  >
                    {copiedId === llmsTxtFile.id ? (
                      <>
                        <Check className="h-4 w-4 mr-1.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-1.5" />
                        Copy
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleDownload(llmsTxtFile.content, "llms.txt")
                    }
                  >
                    <Download className="h-4 w-4 mr-1.5" />
                    Download
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <FileText className="h-10 w-10 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground mb-4">
                  Generate an llms.txt file to help AI assistants understand your
                  website.
                </p>
                <Button
                  onClick={() => handleGenerate("llms-txt")}
                  disabled={loading === "llms-txt"}
                >
                  {loading === "llms-txt" ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <FileText className="h-4 w-4 mr-2" />
                      Generate llms.txt
                    </>
                  )}
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Structured Data Tab */}
          <TabsContent value="structured-data" className="mt-4">
            {structuredDataFile ? (
              <div className="space-y-4">
                <pre className="text-xs bg-muted p-4 rounded-lg overflow-x-auto max-h-80 overflow-y-auto">
                  {structuredDataFile.content}
                </pre>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleCopy(
                        structuredDataFile.content,
                        structuredDataFile.id
                      )
                    }
                  >
                    {copiedId === structuredDataFile.id ? (
                      <>
                        <Check className="h-4 w-4 mr-1.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-1.5" />
                        Copy
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleDownload(
                        structuredDataFile.content,
                        "structured-data.html"
                      )
                    }
                  >
                    <Download className="h-4 w-4 mr-1.5" />
                    Download
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Add this script tag to the &lt;head&gt; section of your HTML.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Code className="h-10 w-10 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground mb-4">
                  Generate Schema.org structured data to improve how search
                  engines and AI understand your content.
                </p>
                <Button
                  onClick={() => handleGenerate("structured-data")}
                  disabled={loading === "structured-data"}
                >
                  {loading === "structured-data" ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Code className="h-4 w-4 mr-2" />
                      Generate Structured Data
                    </>
                  )}
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
