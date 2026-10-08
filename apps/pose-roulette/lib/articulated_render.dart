// Included by guide.dart so the renderer uses the identical image transform.
part of 'guide.dart';

class _ArticulatedGuide extends StatelessWidget {
  const _ArticulatedGuide({required this.source,required this.mask,required this.mode,
    required this.opacity,required this.dim,required this.blur,required this.transform,
    required this.signalColor,required this.mesh,required this.size});
  final ui.Image source;final ui.Image? mask;final String mode;
  final double opacity,dim,blur;final Matrix4 transform;final Color? signalColor;
  final ArticulatedMesh mesh;final Size size;
  @override Widget build(BuildContext context){
    final inverse=Matrix4.inverted(transform);
    final pixels=mesh.source.map((p)=>MatrixUtils.transformPoint(inverse,
      Offset(p.x*size.width,p.y*size.height))).toList();
    final positions=mesh.destination.map((p)=>Offset(p.x*size.width,p.y*size.height)).toList();
    final matte=mask,focus=mode=='outline'||mode=='cutout';
    return BackdropGroup(child:Stack(fit:StackFit.expand,children:[
      // Each backdrop triangle uses the same piecewise affine map as foreground
      // vertices. A rigid shader mask here would dim the wrong person boundary.
      if(matte!=null&&focus)for(final ids in mesh.triangles)
        ClipPath(clipper:_TriangleClipper(ids.map((i)=>positions[i]).toList()),
          child:ShaderMask(blendMode:BlendMode.dstOut,shaderCallback:(_){
            final a=ids.map((i)=>Offset(pixels[i].dx*matte.width/source.width,
              pixels[i].dy*matte.height/source.height)).toList();
            final b=ids.map((i)=>positions[i]).toList();
            return ui.ImageShader(matte,TileMode.decal,TileMode.decal,
              _triangleTransform(a,b).storage);
          },child:BackdropFilter.grouped(filter:ui.ImageFilter.blur(sigmaX:blur,sigmaY:blur),
            child:ColoredBox(color:Colors.black.withValues(alpha:dim.clamp(0.0,1.0)))))),
      CustomPaint(painter:_ArticulatedPainter(source,matte,mode,opacity,
        signalColor,pixels,positions,mesh.triangles)),
    ]));
  }
}

Matrix4 _triangleTransform(List<Offset> a,List<Offset> b){
  final ux=a[1].dx-a[0].dx,uy=a[1].dy-a[0].dy;
  final vx=a[2].dx-a[0].dx,vy=a[2].dy-a[0].dy;
  final determinant=ux*vy-uy*vx;
  final dx=b[1]-b[0],dy=b[2]-b[0];
  final xx=(dx.dx*vy-dy.dx*uy)/determinant;
  final xy=(-dx.dx*vx+dy.dx*ux)/determinant;
  final yx=(dx.dy*vy-dy.dy*uy)/determinant;
  final yy=(-dx.dy*vx+dy.dy*ux)/determinant;
  return Matrix4.identity()..setEntry(0,0,xx)..setEntry(0,1,xy)
    ..setEntry(1,0,yx)..setEntry(1,1,yy)
    ..setEntry(0,3,b[0].dx-xx*a[0].dx-xy*a[0].dy)
    ..setEntry(1,3,b[0].dy-yx*a[0].dx-yy*a[0].dy);
}

class _TriangleClipper extends CustomClipper<Path>{
  _TriangleClipper(this.points);final List<Offset> points;
  @override Path getClip(Size size)=>Path()..moveTo(points[0].dx,points[0].dy)
    ..lineTo(points[1].dx,points[1].dy)..lineTo(points[2].dx,points[2].dy)..close();
  @override bool shouldReclip(covariant _TriangleClipper old)=>true;
}

class _ArticulatedPainter extends CustomPainter{
  _ArticulatedPainter(this.source,this.mask,this.mode,this.opacity,this.signalColor,
    this.texture,this.positions,this.triangles);
  final ui.Image source;final ui.Image? mask;final String mode;final double opacity;
  final Color? signalColor;final List<Offset> texture,positions;final List<List<int>> triangles;
  void draw(Canvas canvas,ui.Image image,Paint paint){
    final shader=ui.ImageShader(image,TileMode.decal,TileMode.decal,Matrix4.identity().storage);
    paint.shader=shader;
    final coordinates=texture.map((p)=>Offset(p.dx*image.width/source.width,
      p.dy*image.height/source.height)).toList();
    final vertices=ui.Vertices(ui.VertexMode.triangles,positions,
      textureCoordinates:coordinates,indices:triangles.expand((t)=>t).toList());
    try {canvas.drawVertices(vertices,BlendMode.srcOver,paint);}
    finally {vertices.dispose();paint.shader=null;shader.dispose();}
  }
  @override void paint(Canvas canvas,Size size){
    final rect=Offset.zero&size,m=mask;
    if((mode=='outline'||mode=='cutout')&&m==null)return;
    canvas.saveLayer(rect,Paint()..color=Colors.white.withValues(alpha:opacity.clamp(0.0,1.0)));
    if(mode=='ghost'){draw(canvas,source,Paint()..filterQuality=FilterQuality.medium);}
    else if(m!=null){
      if(mode=='cutout'){
        canvas.saveLayer(rect,Paint());draw(canvas,source,Paint());
        draw(canvas,m,Paint()..blendMode=BlendMode.dstIn);canvas.restore();
      }
      canvas.saveLayer(rect,Paint());
      // Filter the completed matte layer, not individual mesh geometry draws.
      canvas.saveLayer(rect,Paint()..imageFilter=ui.ImageFilter.dilate(radiusX:4,radiusY:4));
      draw(canvas,m,Paint()..colorFilter=ColorFilter.mode(signalColor??const Color(0xffeed4ff),BlendMode.srcIn));
      canvas.restore();
      draw(canvas,m,Paint()..blendMode=BlendMode.dstOut);canvas.restore();
    }
    canvas.restore();
  }
  @override bool shouldRepaint(covariant _ArticulatedPainter old)=>true;
}

