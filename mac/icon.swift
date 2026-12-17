import CoreGraphics
import ImageIO
import Foundation
import UniformTypeIdentifiers

let space = CGColorSpaceCreateDeviceRGB()
let context = CGContext(data:nil, width:1024, height:1024, bitsPerComponent:8, bytesPerRow:4096, space:space, bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
context.translateBy(x:96,y:928)
context.scaleBy(x:13,y:-13)
let base = CGPath(roundedRect:CGRect(x:0,y:0,width:64,height:64), cornerWidth:15,cornerHeight:15,transform:nil)
context.saveGState()
context.setShadow(offset:CGSize(width:0,height:-10),blur:24,color:CGColor(gray:0.12,alpha:0.22))
context.addPath(base)
context.fillPath()
context.restoreGState()
context.addPath(base)
context.clip()
let colors = [CGColor(red:0.59,green:0.45,blue:1,alpha:1),CGColor(red:0.32,green:0.20,blue:0.88,alpha:1)] as CFArray
let gradient = CGGradient(colorsSpace:space,colors:colors,locations:[0,1])!
context.drawLinearGradient(gradient,start:.zero,end:CGPoint(x:55,y:63),options:[.drawsAfterEndLocation])
context.setStrokeColor(CGColor(gray:1,alpha:1))
context.setFillColor(CGColor(gray:1,alpha:1))
context.setLineWidth(5)
context.setLineJoin(.round)
context.move(to:CGPoint(x:18,y:46))
context.addLine(to:CGPoint(x:18,y:32))
context.addQuadCurve(to:CGPoint(x:30,y:20),control:CGPoint(x:18,y:20))
context.addLine(to:CGPoint(x:46,y:20))
context.move(to:CGPoint(x:18,y:45))
context.addQuadCurve(to:CGPoint(x:30,y:34),control:CGPoint(x:18,y:34))
context.addLine(to:CGPoint(x:43,y:34))
context.addLine(to:CGPoint(x:43,y:44))
context.strokePath()
context.addPath(CGPath(roundedRect:CGRect(x:10.5,y:38,width:15,height:15),cornerWidth:4,cornerHeight:4,transform:nil))
context.fillPath()
context.fillEllipse(in:CGRect(x:36,y:12,width:16,height:16))
context.setFillColor(CGColor(red:0.59,green:0.96,blue:0.85,alpha:1))
context.addLines(between:[CGPoint(x:43,y:35),CGPoint(x:52,y:44),CGPoint(x:43,y:53),CGPoint(x:34,y:44)])
context.fillPath()
let output = CGImageDestinationCreateWithURL(URL(fileURLWithPath:"build/base.png") as CFURL,UTType.png.identifier as CFString,1,nil)!
CGImageDestinationAddImage(output,context.makeImage()!,nil)
precondition(CGImageDestinationFinalize(output))
