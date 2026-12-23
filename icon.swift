import AppKit
let rep = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:1024,pixelsHigh:1024,bitsPerSample:8,samplesPerPixel:3,hasAlpha:false,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:rep)
NSColor(red:0.03,green:0.13,blue:0.19,alpha:1).setFill()
NSBezierPath(rect:NSRect(x:0,y:0,width:1024,height:1024)).fill()
for i in 0...1 {
 let y = CGFloat(i*174)
 let p = NSBezierPath()
 p.move(to:CGPoint(x:152,y:330+y))
 p.line(to:CGPoint(x:512,y:594+y))
 p.line(to:CGPoint(x:872,y:330+y))
 p.lineWidth = 92
 p.lineJoinStyle = .round
 (i == 1 ? NSColor.white : NSColor(red:0.26,green:0.91,blue:0.76,alpha:1)).setStroke()
 p.stroke()
}
let path="App/Assets.xcassets/AppIcon.appiconset"
try FileManager.default.createDirectory(atPath:path,withIntermediateDirectories:true)
try rep.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:path+"/icon.png"))
try #"{"images":[{"filename":"icon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}"#.write(toFile:path+"/Contents.json",atomically:true,encoding:.utf8)
