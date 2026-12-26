// Score the very same 8-byte message with all 256 first-eight-cycle ready masks.
`timescale 1ns/1ps
module traffic #(parameter integer REG_TYPE=1);
  reg clk=0,reset=1,iv=0,orr=0;
  wire ir,ov,ol; wire [7:0] od;
  reg [7:0] data=0;
  integer tx,rx,i,mask,stall,stallLast,maxCycles;
  reg [7:0] held;
  axis_register #(.REG_TYPE(REG_TYPE),.DATA_WIDTH(8)) dut(
    .clk(clk),.rst(reset),
    .s_axis_tdata(data),.s_axis_tvalid(iv),.s_axis_tready(ir),.s_axis_tlast(tx==7),
    .s_axis_tkeep(1'b1),.s_axis_tid(8'd0),.s_axis_tdest(8'd0),.s_axis_tuser(1'b0),
    .m_axis_tdata(od),.m_axis_tvalid(ov),.m_axis_tready(orr),.m_axis_tlast(ol));
  task automatic tick;
    begin #5 clk=1; #5 clk=0; end
  endtask
  initial begin
    maxCycles=0;
    for(mask=0;mask<256;mask=mask+1) begin
      reset=1; iv=0; orr=0; tx=0; rx=0; stall=0;
      tick(); tick(); reset=0; tick(); // registered ready settles
      i=0;
      while(rx<8 && i<40) begin
        iv=(tx<8); data=8'hA1+tx;
        orr=(i>=8) || ((mask>>i)&1); #4;
        if((^ir===1'bx) || (^ov===1'bx)) $fatal(1,"invalid handshake pins");
        if(stall && (!ov || held!==od || stallLast[0]!==ol)) $fatal(1,"output changed while held");
        if(mask==255 || mask==170 || mask==0)
          $display("EDGE %0d %0d %b %b %b %b %0d %0d",mask,i,iv,ir,ov,orr,iv?data:0,ov?od:0);
        stall=ov&&!orr; held=od; stallLast=ol;
        if(ov && orr) begin
          if(od!==(8'hA1+rx) || ol!==(rx==7)) $fatal(1,"byte order or last mismatch");
          rx=rx+1;
        end
        #1 clk=1; #4;
        if(iv && ir_at_edge) tx=tx+1;
        if(rx>tx) $fatal(1,"phantom output");
        #1 clk=0;
        i=i+1;
      end
      if(rx!=8 || tx!=8) $fatal(1,"message not delivered");
      iv=0; orr=1; #4;
      if(ov!==0) $fatal(1,"duplicate byte");
      #1 clk=1; #5 clk=0;
      $display("DONE %0d %0d",mask,i);
    end
    $finish;
  end
  reg ir_at_edge;
  always @(posedge clk) ir_at_edge <= ir;
endmodule
