import React, { useState } from 'react';
import { FileUpload } from '@/components/FileUpload';
import { DataPreview } from '@/components/DataPreview';
import { Dataset } from '@/types/data';
import { analyzeDataset } from '@/utils/dataUtils';
import { BarChart3, Brain, Sparkles } from 'lucide-react';
import TechText from '@/Components/TechText';
import Footer from '@/Components/Footer';

const Index = () => {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleDataLoaded = (data: any[], filename: string) => {
    setIsLoading(true);
    // Simulate processing time for better UX
    setTimeout(() => {
      const analyzedDataset = analyzeDataset(data, filename);
      setDataset(analyzedDataset);
      setIsLoading(false);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="border-b bg-gradient-to-br from-background to-accent/5">
        <div className="container mx-auto px-4 pt-14 pb-10">
          <div className="text-center space-y-4 max-w-5xl mx-auto">

            {/* TechText Hero — line 1 */}
            <div className="w-full h-36">
              <TechText
                text="Make images"
                fontSize={130}
                fontWeight={700}
                letterSpacing={-0.04}
                reveal="letter"
                dashLength={5}
                dashGap={3}
                strokeWidth={1.5}
                specks={14}
                intro="assemble"
                introDuration={1.8}
                sweep
                clickKick
                draggable
                bounce={0.5}
                guides={false}
                align="center"
              />
            </div>

            {/* TechText Hero — line 2 */}
            <div className="w-full h-36">
              <TechText
                text="speak in pixels."
                fontSize={130}
                fontWeight={700}
                letterSpacing={-0.04}
                reveal="letter"
                dashLength={5}
                dashGap={3}
                strokeWidth={1.5}
                specks={14}
                intro="assemble"
                introDuration={2.2}
                sweep
                clickKick
                draggable
                bounce={0.5}
                guides={false}
                align="center"
              />
            </div>

            <p className="text-xl lg:text-2xl text-muted-foreground leading-relaxed pt-2">
              Your friendly data science companion. Upload any CSV or Excel file and explore it with 
              powerful analytics, beautiful visualizations, and intelligent insights — no coding required.
            </p>
            <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                <span>Smart Analysis</span>
              </div>
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4" />
                <span>Auto Detection</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>Beautiful Insights</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        {!dataset ? (
          <div className="max-w-2xl mx-auto">
            <FileUpload onDataLoaded={handleDataLoaded} isLoading={isLoading} />
          </div>
        ) : (
          <DataPreview dataset={dataset} />
        )}
      </div>

      <Footer />
    </div>
  );
};

export default Index;
