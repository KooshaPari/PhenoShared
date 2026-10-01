/*
 * Vendored ES module generated from `thin-plate-spline` 0.1.0.
 * Upstream: https://github.com/pravoobi/try-on/tree/main/packages/thin-plate-spline
 * Source blob audited: ed4e78d97c36e66bbe263cb7f9bdf6e5f076fd9c
 * License: MIT (see thin-plate-spline-0.1.0.LICENSE)
 */
function radialBasis(r2){return r2<=0?0:r2*Math.log(r2);}
function solveLinearSystem(a,b){
  const n=b.length,m=a.map(row=>row.slice()),rhs=b.slice();
  for(let col=0;col<n;col++){
    let pivot=col;
    for(let row=col+1;row<n;row++)if(Math.abs(m[row][col])>Math.abs(m[pivot][col]))pivot=row;
    if(Math.abs(m[pivot][col])<1e-12)throw new Error('tps-warp: singular TPS system (control points may be collinear/duplicated)');
    if(pivot!==col){[m[col],m[pivot]]=[m[pivot],m[col]];[rhs[col],rhs[pivot]]=[rhs[pivot],rhs[col]];}
    for(let row=col+1;row<n;row++){
      const factor=m[row][col]/m[col][col];if(factor===0)continue;
      for(let k=col;k<n;k++)m[row][k]-=factor*m[col][k];
      rhs[row]-=factor*rhs[col];
    }
  }
  const x=new Array(n).fill(0);
  for(let row=n-1;row>=0;row--){let sum=rhs[row];for(let k=row+1;k<n;k++)sum-=m[row][k]*x[k];x[row]=sum/m[row][row];}
  return x;
}
export class ThinPlateSpline{
  constructor(src,dst){
    if(src.length!==dst.length)throw new Error('tps-warp: src/dst length mismatch');
    if(src.length<3)throw new Error('tps-warp: need at least 3 control points');
    const n=src.length;this.controlPoints=src.slice();const size=n+3;
    const matrix=Array.from({length:size},()=>new Array(size).fill(0));
    for(let i=0;i<n;i++){
      for(let j=0;j<n;j++){const dx=src[i][0]-src[j][0],dy=src[i][1]-src[j][1];matrix[i][j]=radialBasis(dx*dx+dy*dy);}
      matrix[i][n]=1;matrix[i][n+1]=src[i][0];matrix[i][n+2]=src[i][1];matrix[n][i]=1;matrix[n+1][i]=src[i][0];matrix[n+2][i]=src[i][1];
    }
    const rhsX=[...dst.map(p=>p[0]),0,0,0],rhsY=[...dst.map(p=>p[1]),0,0,0];
    const solX=solveLinearSystem(matrix,rhsX),solY=solveLinearSystem(matrix,rhsY);
    this.wx=solX.slice(0,n);this.ax=[solX[n],solX[n+1],solX[n+2]];this.wy=solY.slice(0,n);this.ay=[solY[n],solY[n+1],solY[n+2]];
  }
  eval(p){let x=this.ax[0]+this.ax[1]*p[0]+this.ax[2]*p[1],y=this.ay[0]+this.ay[1]*p[0]+this.ay[2]*p[1];
    for(let i=0;i<this.controlPoints.length;i++){const dx=p[0]-this.controlPoints[i][0],dy=p[1]-this.controlPoints[i][1],u=radialBasis(dx*dx+dy*dy);x+=this.wx[i]*u;y+=this.wy[i]*u;}return [x,y];}
}
export const DEFAULT_WARP_GRID={cols:16,rows:24};
function drawTexturedTriangle(ctx,image,src,dst){
  const [[sx0,sy0],[sx1,sy1],[sx2,sy2]]=src,[[dx0,dy0],[dx1,dy1],[dx2,dy2]]=dst;
  const u1=sx1-sx0,v1=sy1-sy0,u2=sx2-sx0,v2=sy2-sy0,x1=dx1-dx0,y1=dy1-dy0,x2=dx2-dx0,y2=dy2-dy0;
  const delta=u1*v2-u2*v1;if(Math.abs(delta)<1e-9)return;
  const a=(x1*v2-x2*v1)/delta,b=(y1*v2-y2*v1)/delta,c=(x2*u1-x1*u2)/delta,d=(y2*u1-y1*u2)/delta,e=dx0-a*sx0-c*sy0,f=dy0-b*sx0-d*sy0;
  ctx.save();ctx.beginPath();ctx.moveTo(dx0,dy0);ctx.lineTo(dx1,dy1);ctx.lineTo(dx2,dy2);ctx.closePath();ctx.clip();ctx.setTransform(a,b,c,d,e,f);ctx.drawImage(image,0,0);ctx.restore();
}
function expandedBBox(points,marginXFrac,marginYFrac,maxW,maxH){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);const mx=(maxX-minX)*marginXFrac,my=(maxY-minY)*marginYFrac;return {minX:Math.max(0,minX-mx),maxX:Math.min(maxW,maxX+mx),minY:Math.max(0,minY-my),maxY:Math.min(maxH,maxY+my)};}
export function renderGarmentWarp(image,srcAnchors,dstAnchors,outputWidth,outputHeight,grid=DEFAULT_WARP_GRID,marginXFrac=.6,marginYFrac=.15){
  const tps=new ThinPlateSpline(srcAnchors,dstAnchors);const canvas=new OffscreenCanvas(outputWidth,outputHeight);const ctx=canvas.getContext('2d');if(!ctx)throw new Error('tps-warp: no 2d context');
  const {cols,rows}=grid,imgW=image.width,imgH=image.height,bbox=expandedBBox(srcAnchors,marginXFrac,marginYFrac,imgW,imgH),srcGrid=[],dstGrid=[];
  for(let j=0;j<=rows;j++){const sr=[],dr=[],v=bbox.minY+(bbox.maxY-bbox.minY)*(j/rows);for(let i=0;i<=cols;i++){const u=bbox.minX+(bbox.maxX-bbox.minX)*(i/cols),p=[u,v];sr.push(p);dr.push(tps.eval(p));}srcGrid.push(sr);dstGrid.push(dr);}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const s00=srcGrid[j][i],s10=srcGrid[j][i+1],s01=srcGrid[j+1][i],s11=srcGrid[j+1][i+1],d00=dstGrid[j][i],d10=dstGrid[j][i+1],d01=dstGrid[j+1][i],d11=dstGrid[j+1][i+1];drawTexturedTriangle(ctx,image,[s00,s10,s01],[d00,d10,d01]);drawTexturedTriangle(ctx,image,[s10,s11,s01],[d10,d11,d01]);}
  return canvas;
}
